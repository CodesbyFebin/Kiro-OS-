/* KIRO OS — Kiro bridge client (ACP over a local WebSocket).
   Talks to tools/kiro-bridge.mjs. One connection + one ACP session per sandbox
   (ide | cli | crew); each has its own agent process and working directory.
   Nothing here runs Kiro in the browser: it only drives a process on your machine. */
(function (G) {
  'use strict';
  var U = G.KIRO, S = U.Store, R = U.RPC, C = {}, nextId = 1;
  var SB = ['ide', 'cli', 'crew'];

  function ev(a, d) { try { S.evidenceAppend('bridge', a, d); } catch (e) { } }
  function need(sb) { var c = C[sb]; if (!c || !c.ready) throw Object.assign(new Error('bridge not connected for ' + sb), { rpcCode: -32602 }); return c; }
  function send(c, obj) { c.ws.send(JSON.stringify({ line: JSON.stringify(obj) })); }
  function req(c, method, params, timeout) {
    return new Promise(function (res, rej) {
      var id = nextId++, t = setTimeout(function () { delete c.pending[id]; rej(new Error('timeout: ' + method)); }, timeout || 120000);
      c.pending[id] = { res: res, rej: rej, t: t, chunks: [] };
      send(c, { jsonrpc: '2.0', id: id, method: method, params: params });
    });
  }
  function onAgent(c, sb, j) {
    if (j.method === 'session/update') {
      var u = (j.params || {}).update || {}, p = c.cur;
      if (p && u.sessionUpdate === 'agent_message_chunk' && u.content && u.content.text) p.chunks.push(u.content.text);
      if (u.sessionUpdate === 'tool_call') ev('bridge.' + sb + '.tool_call', String(u.title || u.toolCallId || ''));
      return;
    }
    if (j.method === 'session/request_permission' && j.id !== undefined) {
      var opts = (j.params || {}).options || [], tc = (j.params || {}).toolCall || {}, title = tc.title || 'tool';
      var approved = typeof G.confirm === 'function' ? G.confirm('Approve ACP tool "' + title + '" in sandbox "' + sb + '"?') : false;
      var pick = approved ? opts.filter(function (o) { return o.kind === 'allow_once'; })[0] : opts.filter(function (o) { return /^reject/.test(o.kind || ''); })[0];
      ev('bridge.' + sb + '.permission', (pick ? (approved ? 'human-approved: ' : 'rejected: ') : 'cancelled: ') + title);
      send(c, { jsonrpc: '2.0', id: j.id, result: { outcome: pick ? { outcome: 'selected', optionId: pick.optionId } : { outcome: 'cancelled' } } });
      return;
    }
    if (j.id !== undefined && j.method) { // any other agent->client request: not supported here
      send(c, { jsonrpc: '2.0', id: j.id, error: { code: -32601, message: 'client does not implement ' + j.method } }); return;
    }
    var q = c.pending[j.id]; if (!q) return;
    clearTimeout(q.t); delete c.pending[j.id];
    if (j.error) q.rej(new Error(j.error.message || 'agent error')); else q.res(j.result);
  }

  function connect(p) {
    var sb = p.sandbox; if (SB.indexOf(sb) < 0) throw Object.assign(new Error('sandbox must be one of ' + SB.join(', ')), { rpcCode: -32602 });
    if (!p.token) throw Object.assign(new Error('missing param: token'), { rpcCode: -32602 });
    if (C[sb]) { try { C[sb].ws.close(); } catch (e) { } delete C[sb]; }
    var url = (p.url || 'ws://127.0.0.1:7777') + '/?sandbox=' + sb + '&token=' + encodeURIComponent(p.token);
    return new Promise(function (res, rej) {
      var ws, c = { ws: null, ready: false, pending: {}, chunks: [], sessionId: null, cwd: null, cur: null, allowOnce: false, lastErr: null };
      try { ws = new WebSocket(url); } catch (e) { return rej(e); }
      c.ws = ws; C[sb] = c;
      var done = false, fail = function (m) { if (!done) { done = true; delete C[sb]; rej(new Error(m)); } };
      var to = setTimeout(function () { fail('bridge did not answer in 8s — is tools/kiro-bridge.mjs running?'); try { ws.close(); } catch (e) { } }, 8000);
      ws.onerror = function () { fail('cannot reach the bridge (wrong port/token, origin refused, or sandbox already attached)'); };
      ws.onclose = function () { c.ready = false; if (C[sb] === c) ev('bridge.' + sb + '.closed', ''); fail('bridge closed'); };
      ws.onmessage = function (e) {
        var m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (m.bridge === 'ready') {
          c.cwd = m.cwd; clearTimeout(to);
          req(c, 'initialize', { protocolVersion: 1, clientCapabilities: {}, clientInfo: { name: 'kiro-os', version: R.build } }, 30000)
            .then(function (ini) { c.agent = ini; return req(c, 'session/new', { cwd: c.cwd, mcpServers: [] }, 30000); })
            .then(function (s) { c.sessionId = s.sessionId; c.ready = true; done = true; ev('bridge.' + sb + '.connected', m.agent);
              res({ sandbox: sb, agent: m.agent, cwd: c.cwd, sessionId: c.sessionId, agentInfo: (c.agent || {}).agentInfo || null }); })
            .catch(function (er) { fail('handshake failed: ' + er.message + (c.lastErr ? ' — ' + c.lastErr : '')); try { ws.close(); } catch (x) { } });
        } else if (m.bridge === 'agent') { try { onAgent(c, sb, JSON.parse(m.line)); } catch (x) { } }
        else if (m.bridge === 'stderr') c.lastErr = String(m.text).trim().slice(0, 300);
        else if (m.bridge === 'error') { c.lastErr = m.message; fail(m.message); }
        else if (m.bridge === 'exit') { c.ready = false; c.lastErr = 'agent exited (' + m.code + ')'; }
      };
    });
  }
  function prompt(p) {
    var c = need(p.sandbox); if (!p.text) throw Object.assign(new Error('missing param: text'), { rpcCode: -32602 });
    if (c.cur) throw Object.assign(new Error('a prompt is already running in ' + p.sandbox), { rpcCode: -32602 });
    c.cur = { chunks: [] };
    ev('bridge.' + p.sandbox + '.prompt', String(p.text).slice(0, 80));
    var cur = c.cur;
    return req(c, 'session/prompt', { sessionId: c.sessionId, prompt: [{ type: 'text', text: String(p.text) }] }, 600000)
      .then(function (r) { c.cur = null; return { sandbox: p.sandbox, text: cur.chunks.join(''), stopReason: (r || {}).stopReason }; },
        function (e) { c.cur = null; throw e; });
  }
  function status() {
    return SB.map(function (sb) { var c = C[sb]; return { sandbox: sb, connected: !!(c && c.ready), cwd: c ? c.cwd : null, sessionId: c ? c.sessionId : null, busy: !!(c && c.cur), lastError: c ? c.lastErr : null }; });
  }
  function disconnect(p) { var c = C[p.sandbox]; if (c) { try { c.ws.close(); } catch (e) { } delete C[p.sandbox]; } return { sandbox: p.sandbox, connected: false }; }

  R.methods['bridge.connect'] = function (p) { return connect(p); };
  R.methods['bridge.prompt'] = function (p) { return prompt(p); };
  R.methods['bridge.status'] = function () { return status(); };
  R.methods['bridge.disconnect'] = function (p) { return disconnect(p); };
  G.KIRO.Bridge = { connect: connect, prompt: prompt, status: status, disconnect: disconnect };
})(window);
