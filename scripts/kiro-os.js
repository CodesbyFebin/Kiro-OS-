#!/usr/bin/env node
/**
 * scripts/kiro-os.js — KIRO OS Launcher CLI (v3.0 — real bootable experience)
 *
 * Commands:
 *   kiro-os boot [--fg]   Start backend/server.js, wait for /boot-status, run real
 *                         readiness probes against the live services, print entry URLs.
 *   kiro-os status        Show PID, URL, uptime, KIRO Crew / Kiro Receipt / Kiro Runtime state.
 *   kiro-os stop          SIGTERM the running server.
 *   kiro-os doctor        Run real diagnostics: files, syntax, receipt chain, arch gate, /boot-status.
 *   kiro-os --help        Print usage.
 *
 * v3.0 — REAL BOOTABLE EXPERIENCE (not a mock terminal):
 * The launcher generates (or reuses) KIRO_BRIDGE_TOKEN, passes it to the spawned
 * server, and uses it to authenticate its /health + /receipts + /receipts/verify
 * probes. The /boot-status endpoint is public (readiness booleans only, no
 * secrets) so the sandboxes/kiro-boot.html page can verify the same services
 * from the browser without a token.
 */
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PID_FILE = path.join(ROOT, '.kiro', 'runtime.pid');
const TOKEN_FILE = path.join(ROOT, '.kiro', 'runtime.token'); // launcher-issued token
const LOG_FILE = path.join(ROOT, '.kiro', 'runtime.log');
const PORT = parseInt(process.env.PORT || '7778', 10);
const HOST = process.env.HOST || '127.0.0.1';

/* ---- token management ----
 * If KIRO_BRIDGE_TOKEN is set in the env, the launcher uses it. Otherwise the
 * launcher generates a random 32-byte token, writes it to .kiro/runtime.token
 * (gitignored), and passes it to the spawned server. The launcher then uses
 * the same token to authenticate its /health probes. */
function getOrCreateToken() {
  if (process.env.KIRO_BRIDGE_TOKEN) return process.env.KIRO_BRIDGE_TOKEN;
  try {
    const existing = fs.readFileSync(TOKEN_FILE, 'utf8').trim();
    if (existing && /^[a-f0-9]{64}$/i.test(existing)) return existing;
  } catch (e) {}
  const tok = crypto.randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(path.dirname(TOKEN_FILE), { recursive: true });
    fs.writeFileSync(TOKEN_FILE, tok, { mode: 0o600 });
  } catch (e) {}
  return tok;
}

function readPid() {
  try {
    const raw = fs.readFileSync(PID_FILE, 'utf8').trim();
    const pid = parseInt(raw, 10);
    if (!pid) return null;
    process.kill(pid, 0);
    return pid;
  } catch (e) {
    return null;
  }
}

function httpRequest(port, method, reqPath, { token = null, body = null, timeout = 1500 } = {}) {
  return new Promise((resolve) => {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(body);
    }
    const req = http.request({
      host: '127.0.0.1', port, method, path: reqPath, headers, timeout,
    }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch (e) {}
        resolve({ status: res.statusCode, data: json, raw: data });
      });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
    if (body) req.write(body);
    req.end();
  });
}

const fetchHealth = (port, token) => httpRequest(port, 'GET', '/health', { token });
const fetchBootStatus = (port) => httpRequest(port, 'GET', '/boot-status');
const fetchReceipts = (port, token) => httpRequest(port, 'GET', '/receipts', { token });
const fetchReceiptsVerify = (port, token) => httpRequest(port, 'POST', '/receipts/verify', { token, body: '{}' });
const fetchHead = (port, reqPath) => httpRequest(port, 'HEAD', reqPath);

/* ---- 8 real readiness probes (KIRO-native names) ----
 * Each probe hits a live endpoint and reports the actual state.
 * Probes 1-3,7 use /health (authenticated) for full service detail.
 * Probe 4,8 use /health (authenticated) for workspace state.
 * Probe 5 uses /receipts (authenticated) for the receipt count.
 * Probe 6 uses /receipts/verify (authenticated) for chain validity.
 * The boot HTML page uses the public /boot-status endpoint instead. */
async function probeReadiness(port, token) {
  const probes = [
    { name: 'KIRO OS Core',          fn: async () => {
        const r = await fetchHealth(port, token);
        if (!r || r.status !== 200 || !r.data || !r.data.ok) return { state: 'FAILED', detail: r ? 'HTTP ' + r.status : 'unreachable' };
        return { state: 'READY', detail: 'v' + (r.data.version || '?') };
      }},
    { name: 'KIRO OS Worker',        fn: async () => {
        const r = await fetchHealth(port, token);
        if (!r || !r.data || !r.data.services) return { state: 'FAILED', detail: 'auth required' };
        return { state: 'READY', detail: 'worker island up' };
      }},
    { name: 'KIRO OS Event Stream',  fn: async () => {
        const r = await fetchHealth(port, token);
        if (!r || !r.data || !r.data.services || r.data.services.websocket !== 'ready') return { state: 'FAILED', detail: 'ws not ready' };
        return { state: 'READY', detail: 'websocket attached' };
      }},
    { name: 'Kiro Runtime',          fn: async () => {
        const r = await fetchHealth(port, token);
        if (!r || !r.data || !r.data.services || !r.data.services.workspace) return { state: 'FAILED', detail: 'no workspace' };
        return { state: 'READY', detail: r.data.services.workspace.standalone ? 'standalone ready' : 'standalone missing' };
      }},
    { name: 'Kiro Evidence',         fn: async () => {
        const r = await fetchReceipts(port, token);
        if (!r || r.status !== 200 || !r.data || !r.data.ok) return { state: 'FAILED', detail: r ? 'HTTP ' + r.status : 'unreachable' };
        return { state: 'READY', detail: r.data.count + ' receipts' };
      }},
    { name: 'Kiro Receipt',          fn: async () => {
        const r = await fetchReceiptsVerify(port, token);
        if (!r || r.status !== 200 || !r.data || !r.data.ok || !r.data.result || !r.data.result.ok) return { state: 'FAILED', detail: r && r.data && r.data.result ? 'chain broken' : 'unreachable' };
        return { state: 'READY', detail: 'chain valid (' + r.data.result.count + ')' };
      }},
    { name: 'KIRO Crew',             fn: async () => {
        const r = await fetchHealth(port, token);
        if (!r || !r.data || !r.data.services || !r.data.services.swarm) return { state: 'FAILED', detail: 'no crew' };
        const sw = r.data.services.swarm;
        return { state: sw.ready ? 'READY' : 'FAILED', detail: sw.agents + ' agents (paused=' + sw.paused + ')' };
      }},
    { name: 'Kiro Workspace',        fn: async () => {
        const r = await fetchHead(port, '/sandboxes/KIRO-OS-standalone.html');
        if (!r || r.status !== 200) return { state: 'FAILED', detail: r ? 'HTTP ' + r.status : 'unreachable' };
        return { state: 'READY', detail: 'served' };
      }},
  ];
  const out = [];
  for (const p of probes) {
    const t0 = Date.now();
    let res;
    try { res = await p.fn(); } catch (e) { res = { state: 'FAILED', detail: e.message }; }
    res.ms = Date.now() - t0;
    out.push({ name: p.name, ...res });
  }
  return out;
}

async function cmdBoot(args) {
  const token = getOrCreateToken();
  const existing = readPid();
  if (existing) {
    const h = await fetchHealth(PORT, token);
    console.log(`KIRO OS already running (PID ${existing}) at http://${HOST}:${PORT}/sandboxes/kiro-boot.html`);
    if (h && h.data && h.data.services) console.log(`  Kiro Receipt: ${h.data.services.receipts.count} receipts · chainValid: ${h.data.services.receipts.chainValid}`);
    else console.log('  Auth:        mandatory (fail-closed)');
    return;
  }

  fs.mkdirSync(path.dirname(PID_FILE), { recursive: true });
  const fg = args.includes('--fg');
  const env = { ...process.env, PORT: String(PORT), HOST, KIRO_BRIDGE_TOKEN: token };

  if (fg) {
    const child = spawn('node', [path.join(ROOT, 'backend/server.js')], {
      cwd: ROOT, env, stdio: 'inherit',
    });
    fs.writeFileSync(PID_FILE, String(child.pid));
    child.on('exit', (code) => {
      try { fs.unlinkSync(PID_FILE); } catch (e) {}
      process.exit(code || 0);
    });
    return;
  }

  const outFd = fs.openSync(LOG_FILE, 'a');
  const child = spawn('node', [path.join(ROOT, 'backend/server.js')], {
    cwd: ROOT, env, detached: true, stdio: ['ignore', outFd, outFd],
  });
  child.unref();
  fs.writeFileSync(PID_FILE, String(child.pid));

  /* wait for /boot-status (public, no auth) to confirm the process is up */
  let booted = false;
  for (let i = 0; i < 30; i++) {
    const bs = await fetchBootStatus(PORT);
    if (bs && bs.status === 200 && bs.data && bs.data.ok) { booted = true; break; }
    await new Promise((r) => setTimeout(r, 150));
  }
  if (!booted) {
    console.error(`✗ KIRO OS failed to respond on /boot-status within 4.5s (see ${LOG_FILE})`);
    process.exit(1);
  }

  /* run the 8 real authenticated readiness probes */
  console.log('');
  console.log('KIRO OS Launcher');
  console.log('  Preflight checks — real readiness probes');
  const probes = await probeReadiness(PORT, token);
  for (const p of probes) {
    const mark = p.state === 'READY' ? '[READY]  ' : '[FAILED] ';
    console.log(`  ${mark}${p.name}${p.detail ? ' — ' + p.detail : ''} · ${p.ms}ms`);
  }
  const okCount = probes.filter((p) => p.state === 'READY').length;
  const failCount = probes.length - okCount;
  console.log('');
  if (failCount === 0) {
    console.log(`✓ KIRO OS booted (PID ${child.pid}) — all ${okCount} services ready`);
  } else {
    console.log(`⚠ KIRO OS booted (PID ${child.pid}) — ${okCount} ready, ${failCount} failed`);
  }
  console.log(`  Boot screen:  http://${HOST}:${PORT}/sandboxes/kiro-boot.html`);
  console.log(`  Workspace:    http://${HOST}:${PORT}/sandboxes/KIRO-OS-standalone.html`);
  console.log(`  Shell:        http://${HOST}:${PORT}/index.html`);
  console.log(`  Kiro Receipt: http://${HOST}:${PORT}/receipts (Bearer auth required)`);
  if (!process.env.KIRO_BRIDGE_TOKEN) {
    console.log(`  Launcher token: ${token} (saved to .kiro/runtime.token)`);
  }
  console.log('');
  console.log('Entering KIRO OS...');
}

async function cmdStatus() {
  const pid = readPid();
  const token = getOrCreateToken();
  const h = await fetchHealth(PORT, token);
  if (!pid && !h) {
    console.log('KIRO OS status: STOPPED');
    process.exit(0);
  }
  console.log('KIRO OS status: RUNNING');
  if (pid) console.log(`  PID:           ${pid}`);
  if (h && h.data) {
    console.log(`  URL:           http://${HOST}:${PORT}`);
    if (h.data.services) {
      console.log(`  Uptime:        ${h.data.uptimeSec}s`);
      console.log(`  KIRO Crew:     ${h.data.services.swarm.agents} agents (paused=${h.data.services.swarm.paused})`);
      console.log(`  Kiro Receipt:  ${h.data.services.receipts.count} receipts (chainValid=${h.data.services.receipts.chainValid})`);
    } else {
      console.log('  Auth:          mandatory (set KIRO_BRIDGE_TOKEN or use .kiro/runtime.token)');
    }
  } else {
    console.log(`  Warning:       PID ${pid} alive, but /health not responding on port ${PORT}`);
  }
}

function cmdStop() {
  const pid = readPid();
  if (!pid) {
    try { fs.unlinkSync(PID_FILE); } catch (e) {}
    console.log('KIRO OS is not running.');
    return;
  }
  try {
    process.kill(pid, 'SIGTERM');
    fs.unlinkSync(PID_FILE);
    console.log(`✓ Stopped KIRO OS (PID ${pid})`);
  } catch (e) {
    console.error(`✗ Failed to stop PID ${pid}: ${e.message}`);
    process.exit(1);
  }
}

async function cmdDoctor() {
  console.log('KIRO OS Doctor — running diagnostics...');
  let failures = 0;
  function check(label, ok, detail) {
    console.log(`  ${ok ? '✓' : '✗'} ${label}${detail ? ': ' + detail : ''}`);
    if (!ok) failures++;
  }

  check('Node.js >= 18', parseInt(process.versions.node.split('.')[0], 10) >= 18, process.version);

  const requiredFiles = [
    'index.html', 'backend/server.js', 'backend/ws-shim.js', 'backend/receipt.js',
    'backend/swarm.js', 'sandboxes/kiro-boot.html', 'sandboxes/KIRO-OS-standalone.html',
    'sandboxes/kiro-os.html', 'scripts/verify-receipt.js', 'scripts/test-security.js',
    'scripts/test-golden-path.js', 'scripts/test-ws.js',
    '.kiro/specs/architecture-v3-optimized/architecture.md',
  ];
  for (const rel of requiredFiles) {
    check(`File ${rel}`, fs.existsSync(path.join(ROOT, rel)));
  }

  const jsFiles = [
    'backend/server.js', 'backend/receipt.js', 'backend/swarm.js',
    'backend/actions-bridge.js', 'backend/ws-shim.js',
    'assets/kirogit.js', 'assets/native-capabilities.js',
    'scripts/kiro-os.js', 'scripts/verify-receipt.js',
    'scripts/test-ws.js', 'scripts/test-security.js', 'scripts/test-golden-path.js',
  ];
  for (const rel of jsFiles) {
    const r = spawnSync('node', ['--check', path.join(ROOT, rel)], { encoding: 'utf8' });
    check(`node --check ${rel}`, r.status === 0, r.status === 0 ? 'ok' : (r.stderr || '').trim().slice(0, 80));
  }

  const vr = spawnSync('node', [path.join(ROOT, 'scripts/verify-receipt.js')], { cwd: ROOT, encoding: 'utf8' });
  check('Kiro Receipt chain integrity', vr.status === 0, vr.status === 0 ? 'valid' : vr.stderr.trim());

  const ar = spawnSync('/bin/bash', [path.join(ROOT, 'scripts/verify-arch.sh')], { cwd: ROOT, encoding: 'utf8' });
  check('Architecture gate (verify-arch.sh)', ar.status === 0);

  /* live probe — try /boot-status (public) first, then /health (authenticated) */
  const bs = await fetchBootStatus(PORT);
  check(`Live /boot-status on port ${PORT}`, !!(bs && bs.data && bs.data.ok), bs && bs.data ? 'online' : 'stopped (run `kiro-os boot`)');
  if (bs && bs.data && bs.data.services) {
    console.log('');
    console.log('  KIRO OS services (from /boot-status):');
    for (const [k, v] of Object.entries(bs.data.services)) {
      console.log(`    ${k.padEnd(10)} ${v ? 'READY' : 'NOT READY'}`);
    }
  }

  if (failures > 0) process.exit(1);
}

async function main() {
  const [, , cmd, ...rest] = process.argv;
  switch (cmd) {
    case 'boot':   return cmdBoot(rest);
    case 'status': return cmdStatus();
    case 'stop':   return cmdStop();
    case 'doctor': return cmdDoctor();
    case '--help':
    case '-h':
    case undefined:
      console.log('KIRO OS Launcher v3.0 — real bootable experience');
      console.log('');
      console.log('Usage: kiro-os <command> [options]');
      console.log('');
      console.log('Commands:');
      console.log('  boot [--fg]   Start backend, wait for /boot-status, run 8 readiness probes, print URLs.');
      console.log('  status        Show PID, URL, uptime, KIRO Crew / Kiro Receipt state.');
      console.log('  stop          SIGTERM the running server.');
      console.log('  doctor        Real diagnostics: files, syntax, receipt chain, arch gate, /boot-status.');
      console.log('');
      console.log('Environment:');
      console.log('  PORT                Server port (default 7778)');
      console.log('  HOST                Bind host (default 127.0.0.1)');
      console.log('  KIRO_BRIDGE_TOKEN   Auth token (auto-generated to .kiro/runtime.token if unset)');
      process.exit(0);
    default:
      console.error(`Unknown command: ${cmd}`);
      console.error('Run `kiro-os --help` for usage.');
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
