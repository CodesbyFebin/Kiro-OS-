/**
 * backend/swarm.js — 6-agent orchestrator with JEVS Gatekeeper pause.
 *
 * Agents: architect, builder, verification, security, crew, ghost_writer.
 * The orchestrator runs a deterministic planner by default; plug a real model in
 * via KIRO_MODEL + a key in Settings to route turns through workers/inference.js
 * or the hosted provider.
 *
 * Every irreversible action pauses the swarm and emits a gatekeeper.pause event;
 * the decision is consumed exactly once via backend/receipt.js, then the swarm
 * resumes.
 */

'use strict';

(function (mod) {
  const RECEIPT = typeof require === 'function' ? require('./receipt.js') : (window.KIRO_RECEIPT);

  const AGENTS = [
    { id: 'architect',    role: 'plans specs and tasks',     policy: 'deny destructive' },
    { id: 'builder',      role: 'writes and runs code',      policy: 'allow runtime.exec' },
    { id: 'verification', role: 'runs tests, signs receipts',policy: 'read-only' },
    { id: 'security',     role: 'reviews policy, flags replay', policy: 'deny destructive' },
    { id: 'crew',         role: 'owns the turn loop',        policy: 'spawn/pause/kill' },
    { id: 'ghost_writer', role: 'drafts narratives',         policy: 'deny exec' },
  ];

  const IRREVERSIBLE = new Set([
    'file.write', 'file.delete', 'runtime.exec', 'git.commit', 'git.merge', 'git.push',
    'approval.consume', 'wallet.transfer', 'whatsapp.send', 'email.send', 'mobile.sms',
    'gatekeeper.decide', 'receipt.write.solved',
  ]);

  const state = {
    running: false,
    paused: false,
    pendingPause: null,
    agents: AGENTS.map((a) => ({ ...a, status: 'idle', lastTurn: null })),
    log: [],
    listeners: {},
  };

  function on(event, fn) {
    (state.listeners[event] = state.listeners[event] || []).push(fn);
  }
  function off(event, fn) {
    if (state.listeners[event]) state.listeners[event] = state.listeners[event].filter((f) => f !== fn);
  }
  function emit(event, payload) {
    state.log.push({ ts: new Date().toISOString(), event, payload });
    (state.listeners[event] || []).forEach((fn) => { try { fn(payload); } catch (e) {} });
  }

  function status() {
    return {
      running: state.running,
      paused: state.paused,
      pendingPause: state.pendingPause,
      agents: state.agents.map((a) => ({ id: a.id, role: a.role, status: a.status, lastTurn: a.lastTurn })),
      logTail: state.log.slice(-20),
    };
  }

  /**
   * Dispatch a capability on behalf of an agent.
   * If the capability is irreversible, the swarm pauses for a gatekeeper decision.
   * Returns either the direct result (for reversible calls) or a promise that
   * resolves when the gatekeeper decides.
   */
  function dispatch(agentId, capability, params) {
    const agent = state.agents.find((a) => a.id === agentId);
    if (!agent) throw new Error('unknown agent: ' + agentId);
    agent.status = 'working';
    agent.lastTurn = { capability, params, ts: new Date().toISOString() };
    emit('agent.turn', { agent: agentId, capability, params });

    if (IRREVERSIBLE.has(capability)) {
      return gatekeeperPause(agentId, capability, params).then((decision) => {
        agent.status = 'idle';
        return decision;
      });
    }

    // reversible: emit + receipt + return
    const r = RECEIPT.write({ agent: agentId, capability, params, outcome: 'ok' });
    emit('receipt', r);
    agent.status = 'idle';
    return Promise.resolve({ ok: true, receipt: r });
  }

  function gatekeeperPause(agentId, capability, params) {
    if (state.paused || state.pendingPause) {
      throw new Error('swarm already paused awaiting gatekeeper decision');
    }
    const invocationId = 'inv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    const paramsHash = RECEIPT.sha256hex(RECEIPT.canonical(params || {}));
    state.paused = true;
    state.pendingPause = { invocationId, agent: agentId, capability, params, paramsHash, ts: new Date().toISOString() };
    emit('gatekeeper.pause', state.pendingPause);
    return new Promise((resolve) => {
      function onDecision(decision) {
        if (decision.invocationId !== invocationId || decision.paramsHash !== paramsHash) return;
        off('gatekeeper.decision', onDecision);
        state.paused = false;
        state.pendingPause = null;
        const outcome = decision.choice === 'approve' ? 'approved' : 'rejected';
        const r = RECEIPT.write({
          agent: agentId, capability, params: { ...params, invocationId, paramsHash },
          outcome,
          nonce: decision.nonce,
          claim: decision.claim || (outcome === 'approved' ? 'approved: ' + capability : 'rejected: ' + capability),
        });
        emit('receipt', r);
        resolve({ ok: outcome === 'approved', receipt: r, choice: decision.choice });
      }
      on('gatekeeper.decision', onDecision);
    });
  }

  /**
   * Human submits a gatekeeper decision.
   */
  function decide(decision) {
    if (!state.pendingPause) throw new Error('no pending pause');
    if (decision.choice !== 'approve' && decision.choice !== 'reject') {
      throw new Error('decision must be approve or reject');
    }
    if (decision.invocationId !== state.pendingPause.invocationId) {
      throw new Error('invocationId mismatch');
    }
    if (decision.paramsHash !== state.pendingPause.paramsHash) {
      throw new Error('parameter mismatch: approval invalidated');
    }
    decision.agent = state.pendingPause.agent;
    decision.capability = state.pendingPause.capability;
    decision.nonce = decision.nonce || ('gk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8));
    emit('gatekeeper.decision', decision);
  }

  function spawn(agentId) {
    const a = state.agents.find((x) => x.id === agentId);
    if (a) a.status = 'idle';
    emit('agent.spawn', { agent: agentId });
  }
  function pause(agentId) {
    const a = state.agents.find((x) => x.id === agentId);
    if (a) a.status = 'paused';
    emit('agent.pause', { agent: agentId });
  }
  function kill(agentId) {
    const a = state.agents.find((x) => x.id === agentId);
    if (a) a.status = 'dead';
    emit('agent.kill', { agent: agentId });
  }

  function start() { state.running = true; emit('swarm.start', {}); }
  function stop()  { state.running = false; emit('swarm.stop', {}); }

  /**
   * Run a scripted plan: a list of { agent, capability, params } steps.
   * Resolves with the list of receipts.
   */
  async function runPlan(steps) {
    start();
    const receipts = [];
    for (const step of steps) {
      const res = await dispatch(step.agent, step.capability, step.params || {});
      if (res && res.receipt) receipts.push(res.receipt);
    }
    stop();
    return receipts;
  }

  /* ---- demo plan (used by the Boot Replay and the ShipOS surface) ---- */
  const DEMO_PLAN = [
    { agent: 'architect',    capability: 'spec.new',       params: { name: 'kiroween-2026' } },
    { agent: 'architect',    capability: 'kb.search',      params: { q: 'evidence chain patterns' } },
    { agent: 'builder',      capability: 'runtime.exec',   params: { code: 'module.exports={ok:true}' } },
    { agent: 'builder',      capability: 'file.write',     params: { path: '/src/hello.js', bytes: 42 } },
    { agent: 'verification', capability: 'tests.run',      params: { suite: 'ARCH-007' }, claim: 'ARCH-007 false-test-report passed' },
    { agent: 'security',     capability: 'policy.read',    params: { workspace: 'kiro-dev' } },
    { agent: 'ghost_writer', capability: 'file.write',     params: { path: '/README.md', bytes: 2048 } },
    { agent: 'crew',         capability: 'gatekeeper.decide', params: { action: 'merge to main' }, claim: 'merge approved by human' },
  ];

  mod.AGENTS = AGENTS;
  mod.IRREVERSIBLE = Array.from(IRREVERSIBLE);
  mod.state = state;
  mod.on = on;
  mod.off = off;
  mod.emit = emit;
  mod.status = status;
  mod.dispatch = dispatch;
  mod.decide = decide;
  mod.spawn = spawn;
  mod.pause = pause;
  mod.kill = kill;
  mod.start = start;
  mod.stop = stop;
  mod.runPlan = runPlan;
  mod.DEMO_PLAN = DEMO_PLAN;
})(typeof module !== 'undefined' ? module.exports = (module.exports || {}) : (window.KIRO_SWARM = window.KIRO_SWARM || {}));
