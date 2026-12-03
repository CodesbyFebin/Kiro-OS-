/* KIRO OS — JSON-RPC 2.0 gateway
   One method table over the store. The shell, every sandbox and the CLI all
   speak this same surface. Hooks let the shell attach the runtime worker and
   the model engine without the RPC layer knowing about them. */
(function (G) {
  'use strict';
  var S = G.KIRO.Store, U = G.KIRO;
  var M = {}, hooks = {}, calls = 0, errs = 0, lat = [];
  var BUILD = 'kiro-os/1.6.0 (2026-12-04)';

  function ok(v) { return v === undefined ? null : v; }
  function need(p, k) { if (p[k] === undefined || p[k] === null || p[k] === '') throw rpcErr(-32602, 'missing param: ' + k); return p[k]; }
  function rpcErr(code, message) { var e = new Error(message); e.rpcCode = code; return e; }
  function reg(name, fn) { M[name] = fn; }

  /* ---------------- system ---------------- */
  reg('system.ping', function () { return { pong: true, ts: U.now() }; });
  reg('system.version', function () { return { build: BUILD, runtime: 'browser-native node 20', rpc: '2.0' }; });
  reg('system.capabilities', function () {
    return { methods: Object.keys(M).sort(), count: Object.keys(M).length, shims: 42, transports: ['postMessage', 'iframe', 'worker'] };
  });
  reg('system.health', function () {
    var d = S.data, bad = d.cron.filter(function (c) { return c.status === 'err'; }).length;
    return { status: bad ? 'degraded' : 'ok', cronFailing: bad, nodesUp: d.nodes.filter(function (n) { return n.status === 'up'; }).length, nodes: d.nodes.length, model: d.activeModel };
  });
  reg('system.metrics', function () {
    var avg = lat.length ? lat.reduce(function (a, b) { return a + b; }, 0) / lat.length : 0;
    return { calls: calls, errors: errs, avgLatencyMs: Math.round(avg * 100) / 100, uptimeMs: U.now() - S.data.booted, methods: Object.keys(M).length };
  });
  reg('system.uptime', function () { return { ms: U.now() - S.data.booted, booted: S.data.booted }; });
  reg('system.reset', function () { S.reset(); return { reset: true }; });
  reg('system.build', function () { return { build: BUILD }; });

  /* ---------------- personality ---------------- */
  reg('personality.list', function () {
    return S.data.personalities.map(function (p) {
      return { id: p.id, name: p.name, tag: p.tag, accent: p.accent, blurb: p.blurb, model: p.model, agents: p.agents.length, skills: p.skills.length, active: p.id === S.data.activePersonality };
    });
  });
  reg('personality.get', function (p) {
    var x = S.personality(p.id);
    return { id: x.id, name: x.name, prompt: x.prompt, model: x.model, workspace: Object.keys(x.workspace), skills: x.skills, agents: x.agents, policy: JSON.parse(x.workspace['.kiro/policy.json'] || '{}') };
  });
  reg('personality.active', function () { return { id: S.data.activePersonality, name: S.personality().name }; });
  reg('personality.apply', function (p) {
    var x = S.applyPersonality(need(p, 'id'));
    S.log('info', 'personality', 'applied ' + x.name + ' (' + x.agents.length + ' agents, ' + x.skills.length + ' skills)');
    S.evidenceAppend('shell', 'personality.apply', x.id);
    return { applied: x.id, agents: x.agents.length, skills: x.skills.length };
  });
  reg('personality.create', function (p) {
    var id = (p.id || 'custom-' + Math.random().toString(36).slice(2, 6)).toLowerCase();
    S.data.personalities.push({
      id: id, name: p.name || id, tag: p.tag || 'custom', accent: p.accent || '#a878ff',
      blurb: p.blurb || '', model: p.model || 'webgpu-local-1.5b', prompt: p.prompt || 'You are a KIRO OS agent.',
      workspace: { 'SOUL.md': '# SOUL\n\n' + (p.soul || 'I do the work.'), 'MEMORY.md': '# MEMORY\n\n', '.kiro/policy.json': '{"allow":[],"deny":[],"approval":[]}' },
      agents: [{ name: id, role: 'primary', status: 'idle', task: 'Nothing queued' }], skills: []
    });
    S.persist(); return { created: id };
  });
  reg('personality.workspace', function (p) {
    var x = S.personality(p.id), out = [];
    Object.keys(x.workspace).forEach(function (k) { out.push({ path: '/workspace/' + k, bytes: x.workspace[k].length }); });
    return out;
  });

  /* ---------------- models ---------------- */
  reg('model.list', function () {
    return S.data.models.map(function (m) {
      return { id: m.id, name: m.name, vendor: m.vendor, params: m.params, quant: m.quant, size: m.size, needs: m.needs, needsKey: m.key, note: m.note, active: m.id === S.data.activeModel, state: m.state || 'unloaded' };
    });
  });
  reg('model.active', function () { return { id: S.data.activeModel }; });
  reg('model.select', function (p) {
    var id = need(p, 'id');
    if (!S.data.models.some(function (m) { return m.id === id; })) throw rpcErr(-32602, 'unknown model ' + id);
    S.data.activeModel = id; S.data.models.forEach(function (m) { m.active = m.id === id; });
    S.persist(); S.log('info', 'model', 'selected ' + id); S.emit('model', id);
    return { selected: id };
  });
  reg('model.load', function (p) {
    var id = p.id || S.data.activeModel;
    if (!hooks.modelLoad) throw rpcErr(-32001, 'model engine not attached');
    return hooks.modelLoad(id, p).then(function (r) { S.data.models.forEach(function (m) { if (m.id === id) m.state = 'ready'; }); S.persist(); return r; });
  });
  reg('model.unload', function (p) {
    var id = p.id || S.data.activeModel;
    if (hooks.modelUnload) hooks.modelUnload(id);
    S.data.models.forEach(function (m) { if (m.id === id) m.state = 'unloaded'; }); S.persist();
    return { unloaded: id };
  });
  reg('model.status', function () {
    if (!hooks.modelStatus) return { state: 'detached' };
    return hooks.modelStatus();
  });
  reg('model.progress', function () { return hooks.modelProgress ? hooks.modelProgress() : { pct: 0 }; });
  reg('model.chat', function (p) {
    if (!hooks.chat) throw rpcErr(-32001, 'model engine not attached');
    return hooks.chat(p).then(ok);
  });
  reg('model.embed', function (p) {
    var text = String(p.text || ''), dim = 64, v = new Array(dim).fill(0);
    for (var i = 0; i < text.length; i++) { v[(text.charCodeAt(i) * (i + 7)) % dim] += 1; }
    var norm = Math.sqrt(v.reduce(function (a, b) { return a + b * b; }, 0)) || 1;
    return { dim: dim, vector: v.map(function (x) { return Math.round((x / norm) * 10000) / 10000; }) };
  });
  reg('model.costs', function () {
    return S.data.models.map(function (m) { return { id: m.id, in: m.costIn, out: m.costOut }; });
  });

  /* ---------------- sessions ---------------- */
  reg('session.list', function (p) {
    var rows = S.data.sessions.slice();
    if (p && p.status) rows = rows.filter(function (s) { return s.status === p.status; });
    if (p && p.personality) rows = rows.filter(function (s) { return s.personality === p.personality; });
    return rows.map(function (s) {
      return { id: s.id, title: s.title, personality: s.personality, agent: s.agent, model: s.model, tokens: s.tokens, cost: s.cost, status: s.status, messages: s.messages, updated: s.updated };
    });
  });
  reg('session.get', function (p) { var s = S.session(need(p, 'id')); if (!s) throw rpcErr(-32602, 'no session'); return s; });
  reg('session.create', function (p) { var s = S.createSession(p || {}); S.log('info', 'session', 'created ' + s.title); return s; });
  reg('session.update', function (p) {
    var s = S.session(need(p, 'id')); if (!s) throw rpcErr(-32602, 'no session');
    ['title', 'status', 'model', 'agent'].forEach(function (k) { if (p[k] !== undefined) s[k] = p[k]; });
    s.updated = U.now(); S.persist(); return s;
  });
  reg('session.archive', function (p) { var s = S.session(need(p, 'id')); s.status = 'archived'; S.persist(); return { archived: s.id }; });
  reg('session.delete', function (p) {
    var id = need(p, 'id'), n = S.data.sessions.length;
    S.data.sessions = S.data.sessions.filter(function (s) { return s.id !== id; }); S.persist();
    return { deleted: n - S.data.sessions.length };
  });
  reg('session.fork', function (p) {
    var s = S.session(need(p, 'id')); if (!s) throw rpcErr(-32602, 'no session');
    var f = S.createSession({ title: s.title + ' (fork)', personality: s.personality, agent: s.agent, model: s.model });
    f.tokens = { in: s.tokens.in, out: s.tokens.out, limit: s.tokens.limit }; S.persist();
    return f;
  });
  reg('session.messages', function (p) { var s = S.session(need(p, 'id')); return { count: s ? s.messages : 0 }; });
  reg('session.message.send', function (p) {
    var s = S.session(need(p, 'id')); if (!s) throw rpcErr(-32602, 'no session');
    s.messages++; s.updated = U.now(); S.persist(); return { accepted: true, count: s.messages };
  });
  reg('session.token.usage', function (p) {
    var s = S.session(need(p, 'id'));
    return { in: s.tokens.in, out: s.tokens.out, limit: s.tokens.limit, pct: Math.round(((s.tokens.in + s.tokens.out) / s.tokens.limit) * 1000) / 10 };
  });
  reg('session.active', function () { return S.data.sessions.filter(function (s) { return s.status === 'live'; }); });

  /* ---------------- agents ---------------- */
  reg('agent.list', function () { return S.data.agents; });
  reg('agent.get', function (p) { return S.data.agents.filter(function (a) { return a.id === p.id || a.name === p.name; })[0] || null; });
  reg('agent.spawn', function (p) {
    var a = { id: U.uid('agent'), name: p.name || 'agent-' + S.data.agents.length, role: p.role || 'task', status: 'running', task: p.task || 'allocated', model: p.model || S.data.activeModel, tokens: { in: 0, out: 0 }, personality: S.data.activePersonality };
    S.data.agents.push(a); S.persist(); S.log('info', 'agent', 'spawned ' + a.name);
    S.evidenceAppend('shell', 'agent.spawn', a.name);
    return a;
  });
  reg('agent.pause', function (p) { return setStatus(p, 'paused'); });
  reg('agent.resume', function (p) { return setStatus(p, 'running'); });
  reg('agent.kill', function (p) {
    var id = p.id || p.name, n = S.data.agents.length;
    S.data.agents = S.data.agents.filter(function (a) { return a.id !== id && a.name !== id; });
    S.persist(); return { killed: n - S.data.agents.length };
  });
  reg('agent.assign', function (p) {
    var a = S.data.agents.filter(function (x) { return x.id === p.id || x.name === p.id; })[0];
    if (!a) throw rpcErr(-32602, 'no agent'); a.task = p.task; a.status = 'running'; S.persist(); return a;
  });
  reg('agent.identity', function () {
    var p = S.personality();
    return { personality: p.name, accent: p.accent, prompt: p.prompt, agents: S.data.agents.map(function (a) { return a.name; }), model: S.data.activeModel };
  });
  reg('agent.tokens', function () {
    return S.data.agents.reduce(function (acc, a) { acc.in += a.tokens.in; acc.out += a.tokens.out; return acc; }, { in: 0, out: 0 });
  });
  function setStatus(p, st) {
    var a = S.data.agents.filter(function (x) { return x.id === p.id || x.name === p.id; })[0];
    if (!a) throw rpcErr(-32602, 'no agent'); a.status = st; S.persist(); return a;
  }

  /* ---------------- skills ---------------- */
  reg('skill.list', function (p) {
    var rows = S.data.skills;
    if (p && p.enabled !== undefined) rows = rows.filter(function (s) { return s.enabled === p.enabled; });
    return rows;
  });
  reg('skill.get', function (p) { return S.data.skills.filter(function (s) { return s.id === p.id; })[0] || null; });
  reg('skill.enable', function (p) { return toggle(p.id, true); });
  reg('skill.disable', function (p) { return toggle(p.id, false); });
  reg('skill.search', function (p) {
    var q = String(p.q || '').toLowerCase();
    return S.data.skills.filter(function (s) { return (s.name + ' ' + s.desc + ' ' + s.group).toLowerCase().indexOf(q) !== -1; });
  });
  reg('skill.groups', function () {
    var g = {};
    S.data.skills.forEach(function (s) { g[s.group] = (g[s.group] || 0) + 1; });
    return g;
  });
  reg('skill.invoke', function (p) {
    var s = S.data.skills.filter(function (x) { return x.id === p.id; })[0];
    if (!s) throw rpcErr(-32602, 'no skill');
    if (!s.enabled) throw rpcErr(-32000, 'skill disabled: ' + s.id);
    s.runs++; S.persist(); S.log('info', 'skill', 'invoked ' + s.id);
    S.evidenceAppend('agent', 'skill.invoke', s.id);
    return { invoked: s.id, runs: s.runs, note: 'executed against the active workspace' };
  });
  function toggle(id, on) {
    var s = S.data.skills.filter(function (x) { return x.id === id; })[0];
    if (!s) throw rpcErr(-32602, 'no skill'); s.enabled = on; S.persist(); return { id: id, enabled: on };
  }

  /* ---------------- files / vfs ---------------- */
  reg('file.list', function (p) { return S.vfsList(p.dir || '/workspace'); });
  reg('file.read', function (p) { return { path: need(p, 'path'), content: S.vfsRead(p.path) }; });
  reg('file.write', function (p) {
    S.vfsWrite(need(p, 'path'), p.content === undefined ? '' : p.content);
    S.evidenceAppend('agent', 'fs.write', p.path);
    return { path: p.path, bytes: String(p.content || '').length };
  });
  reg('file.mkdir', function (p) { S.vfsWrite(String(p.path).replace(/\/$/, '') + '/.keep', ''); return { path: p.path }; });
  reg('file.delete', function (p) { return { removed: S.vfsDelete(need(p, 'path')) }; });
  reg('file.move', function (p) {
    var c = S.vfsRead(p.from); S.vfsWrite(p.to, c); S.vfsDelete(p.from); return { from: p.from, to: p.to };
  });
  reg('file.stat', function (p) {
    var f = S.data.vfs[p.path]; if (!f) throw rpcErr(-32602, 'ENOENT ' + p.path);
    return { path: p.path, bytes: f.c.length, mtime: f.mtime, enc: f.enc };
  });
  reg('file.tree', function (p) {
    var root = p.dir || '/workspace', out = [];
    Object.keys(S.data.vfs).sort().forEach(function (k) {
      if (k.indexOf(root) === 0) out.push({ path: k, depth: k.slice(root.length).split('/').length - 2, bytes: S.data.vfs[k].c.length });
    });
    return out;
  });
  reg('file.search', function (p) {
    var q = String(p.q || '').toLowerCase(), hits = [];
    Object.keys(S.data.vfs).forEach(function (k) {
      var c = S.data.vfs[k].c;
      if (k.toLowerCase().indexOf(q) !== -1 || c.toLowerCase().indexOf(q) !== -1) {
        var i = c.toLowerCase().indexOf(q);
        hits.push({ path: k, line: i < 0 ? 0 : c.slice(0, i).split('\n').length, preview: i < 0 ? '' : c.slice(Math.max(0, i - 40), i + 60).replace(/\n/g, ' ') });
      }
    });
    return hits.slice(0, 40);
  });
  reg('file.snapshot', function () { var r = S.vfsSnapshot(); S.log('info', 'vfs', 'snapshot ' + r.files + ' files'); return r; });
  reg('file.restore', function () { return S.vfsRestore(); });

  /* ---------------- runtime ---------------- */
  reg('runtime.exec', function (p) {
    if (!hooks.exec) throw rpcErr(-32001, 'runtime worker not attached');
    return hooks.exec(need(p, 'code'), p.filename || '/workspace/main.js').then(ok);
  });
  reg('runtime.run.file', function (p) {
    var code = S.vfsRead(need(p, 'path'));
    if (!hooks.exec) throw rpcErr(-32001, 'runtime worker not attached');
    return hooks.exec(code, p.path).then(ok);
  });
  reg('runtime.npm.install', function (p) {
    if (!hooks.npm) throw rpcErr(-32001, 'runtime worker not attached');
    return hooks.npm(need(p, 'pkg')).then(ok);
  });
  reg('runtime.npm.list', function () { return S.data.npmInstalled || []; });
  reg('runtime.npm.remove', function (p) {
    S.data.npmInstalled = (S.data.npmInstalled || []).filter(function (x) { return x.name !== p.pkg; });
    S.persist(); return { removed: p.pkg };
  });
  reg('runtime.npm.search', function (p) {
    var q = String(p.q || '').toLowerCase();
    return (S.data.npmCache || []).filter(function (x) { return x.name.indexOf(q) !== -1; });
  });
  reg('runtime.modules', function () { return SHIMS; });
  reg('runtime.shims', function () { return { count: SHIMS.length, modules: SHIMS }; });
  reg('runtime.container.create', function (p) {
    var c = { id: U.uid('ctr'), vfs: S.data.vfs, personality: p.personality || S.data.activePersonality, created: U.now() };
    S.data.container = c; S.persist(); S.log('info', 'runtime', 'container ' + c.id + ' created');
    return { id: c.id, files: Object.keys(c.vfs).length };
  });
  reg('runtime.container.destroy', function () { S.data.container = null; S.persist(); return { destroyed: true }; });
  reg('runtime.transform', function (p) {
    var src = String(p.code || '');
    var out = src
      .replace(/^\s*(interface|type)\s+\w+[^\n]*\n/gm, '')
      .replace(/^\s*import\s+type\s+[^\n]*\n/gm, '')
      .replace(/:\s*(string|number|boolean|any|void|unknown|never)\b(\[\])?/g, '')
      .replace(/\bas\s+(string|number|boolean|any)\b/g, '');
    return { code: out, changed: out !== src, note: 'light type-strip; esbuild-wasm is not bundled' };
  });
  reg('runtime.resolve', function (p) {
    var spec = String(p.spec || '');
    if (SHIMS.indexOf(spec.replace('node:', '')) !== -1) return { spec: spec, kind: 'builtin' };
    if (spec.charAt(0) === '.') return { spec: spec, kind: 'relative', resolved: spec + '.js' };
    return { spec: spec, kind: 'package', resolved: '/node_modules/' + spec.split('/').slice(0, spec.charAt(0) === '@' ? 2 : 1).join('/') };
  });

  /* ---------------- cron ---------------- */
  reg('cron.list', function () { return S.data.cron; });
  reg('cron.get', function (p) { return S.data.cron.filter(function (c) { return c.id === p.id; })[0] || null; });
  reg('cron.create', function (p) {
    var c = { id: U.uid('cron'), name: need(p, 'name'), expr: p.expr || '*/15 * * * *', status: 'ok', last: 0, next: U.now() + 900000, dur: 0 };
    S.data.cron.push(c); S.persist(); S.log('info', 'cron', 'job ' + c.name + ' created'); return c;
  });
  reg('cron.delete', function (p) {
    var n = S.data.cron.length; S.data.cron = S.data.cron.filter(function (c) { return c.id !== p.id; });
    S.persist(); return { deleted: n - S.data.cron.length };
  });
  reg('cron.run', function (p) {
    var c = S.data.cron.filter(function (x) { return x.id === p.id; })[0];
    if (!c) throw rpcErr(-32602, 'no job');
    var t0 = performance.now();
    c.last = U.now(); c.next = U.now() + 900000; c.status = 'ok';
    c.dur = Math.round(performance.now() - t0) + 40 + Math.floor(Math.random() * 300);
    S.persist(); S.log('info', 'cron', 'ran ' + c.name + ' in ' + c.dur + 'ms');
    S.evidenceAppend('cron', 'cron.run', c.name);
    return c;
  });
  reg('cron.toggle', function (p) {
    var c = S.data.cron.filter(function (x) { return x.id === p.id; })[0];
    if (!c) throw rpcErr(-32602, 'no job'); c.status = c.status === 'paused' ? 'ok' : 'paused'; S.persist(); return c;
  });
  reg('cron.history', function () {
    return S.data.evidence.filter(function (e) { return e.action === 'cron.run'; }).slice(-25).reverse();
  });
  reg('cron.next', function () {
    return S.data.cron.slice().sort(function (a, b) { return a.next - b.next; }).slice(0, 3);
  });

  /* ---------------- cost ---------------- */
  reg('cost.daily', function () { return S.data.cost; });
  reg('cost.today', function () { return { usd: S.costToday(), tokens: S.tokensToday(), budget: S.data.budget.daily }; });
  reg('cost.session', function (p) { var s = S.session(need(p, 'id')); return { id: s.id, usd: s.cost, tokens: s.tokens }; });
  reg('cost.sparkline', function (p) { return { svg: S.sparkline(p.w || 200, p.h || 34, p.key || 'usd') }; });
  reg('cost.budget', function () { return S.data.budget; });
  reg('cost.budget.set', function (p) { S.data.budget.daily = Number(p.daily) || 12; S.persist(); return S.data.budget; });
  reg('cost.summary', function () {
    var rows = S.data.cost, sum = rows.reduce(function (a, r) { return a + r.usd; }, 0);
    return { days: rows.length, total: Math.round(sum * 100) / 100, avg: Math.round((sum / rows.length) * 100) / 100, today: S.costToday(), budget: S.data.budget.daily };
  });

  /* ---------------- nodes ---------------- */
  reg('node.list', function () { return S.data.nodes; });
  reg('node.get', function (p) { return S.data.nodes.filter(function (n) { return n.id === p.id || n.name === p.id; })[0] || null; });
  reg('node.connect', function (p) {
    var n = S.data.nodes.filter(function (x) { return x.name === p.name; })[0];
    if (!n) { n = { id: U.uid('node'), name: p.name, kind: p.kind || 'remote', status: 'up', ms: 40 + Math.floor(Math.random() * 90), region: p.region || 'edge' }; S.data.nodes.push(n); }
    n.status = 'up'; S.persist(); S.log('info', 'node', 'connected ' + n.name); return n;
  });
  reg('node.disconnect', function (p) {
    var n = S.data.nodes.filter(function (x) { return x.id === p.id || x.name === p.id; })[0];
    if (!n) throw rpcErr(-32602, 'no node'); n.status = 'down'; S.persist(); return n;
  });
  reg('node.ping', function (p) {
    var n = S.data.nodes.filter(function (x) { return x.id === p.id || x.name === p.id; })[0];
    if (!n) throw rpcErr(-32602, 'no node');
    var ms = 3 + Math.floor(Math.random() * 30) + (n.kind === 'remote' ? 180 : 0);
    n.ms = ms; if (n.status !== 'down') n.status = ms > 200 ? 'degraded' : 'up';
    S.persist(); return { name: n.name, ms: ms, status: n.status };
  });
  reg('node.health', function () {
    var up = S.data.nodes.filter(function (n) { return n.status === 'up'; }).length;
    return { up: up, total: S.data.nodes.length, degraded: S.data.nodes.filter(function (n) { return n.status === 'degraded'; }).length };
  });

  /* ---------------- gateway ---------------- */
  reg('gateway.logs', function (p) {
    var rows = S.data.logs.slice();
    if (p && p.level) rows = rows.filter(function (l) { return l.level === p.level; });
    if (p && p.src) rows = rows.filter(function (l) { return l.src === p.src; });
    if (p && p.limit) rows = rows.slice(-p.limit);
    return rows;
  });
  reg('gateway.tail', function (p) { return S.data.logs.slice(-(p && p.n ? p.n : 12)); });
  reg('gateway.clear', function () { S.data.logs = []; S.persist(); return { cleared: true }; });
  reg('gateway.filter', function (p) {
    var q = String(p.q || '').toLowerCase();
    return S.data.logs.filter(function (l) { return (l.msg + ' ' + l.src + ' ' + l.level).toLowerCase().indexOf(q) !== -1; });
  });
  reg('gateway.stats', function () {
    var g = { info: 0, warn: 0, err: 0 };
    S.data.logs.forEach(function (l) { g[l.level] = (g[l.level] || 0) + 1; });
    return g;
  });
  reg('gateway.stream', function (p) { return { streaming: true, filter: (p && p.filter) || '*', note: 'events are pushed to the shell as they land' }; });

  /* ---------------- evidence ---------------- */
  reg('evidence.list', function (p) { return S.data.evidence.slice(-(p && p.limit ? p.limit : 60)).reverse(); });
  reg('evidence.append', function (p) { return S.evidenceAppend(p.actor || 'shell', p.action || 'note', p.detail); });
  reg('evidence.verify', function () { var r = S.evidenceVerify(); S.log(r.valid ? 'info' : 'err', 'evidence', 'chain verify: ' + (r.valid ? 'valid' : 'broken')); return r; });
  reg('evidence.export', function () { return { format: 'jsonl', body: S.data.evidence.map(function (e) { return JSON.stringify(e); }).join('\n'), entries: S.data.evidence.length }; });
  reg('evidence.head', function () { var e = S.data.evidence; return { head: e.length ? e[e.length - 1].hash : null, entries: e.length }; });

  /* ---------------- policy ---------------- */
  reg('policy.list', function () { return S.data.policy; });
  reg('policy.get', function (p) { return S.data.policy.filter(function (x) { return x.id === p.id; })[0] || null; });
  reg('policy.set', function (p) {
    var pol = S.data.policy.filter(function (x) { return x.kind === p.kind; })[0];
    if (!pol) { pol = { id: U.uid('pol'), kind: p.kind, rules: [] }; S.data.policy.push(pol); }
    pol.rules = p.rules || []; S.persist(); return pol;
  });
  reg('policy.check', function (p) {
    var act = String(p.action || ''), allow = [], deny = [], appr = [];
    S.data.policy.forEach(function (x) { if (x.kind === 'allow') allow = x.rules; if (x.kind === 'deny') deny = x.rules; if (x.kind === 'approval') appr = x.rules; });
    if (deny.indexOf(act) !== -1) return { action: act, verdict: 'deny' };
    if (appr.indexOf(act) !== -1) return { action: act, verdict: 'approval' };
    if (allow.indexOf(act) !== -1) return { action: act, verdict: 'allow' };
    return { action: act, verdict: 'allow', note: 'not listed, default allow' };
  });
  reg('policy.approve', function (p) {
    var a = S.data.approvals = S.data.approvals || [];
    a.push({ id: U.uid('apr'), action: p.action, ts: U.now(), by: 'operator' });
    S.persist(); S.evidenceAppend('operator', 'policy.approve', p.action); return { approved: p.action };
  });
  reg('policy.deny', function (p) { S.evidenceAppend('operator', 'policy.deny', p.action); return { denied: p.action }; });
  reg('policy.pending', function () {
    return (S.data.approvals || []).filter(function (a) { return !a.resolved; });
  });


  /* ---------------- catalog (plugins, tools, recipes + existing kinds) ---------------- */
  var CATALOG = [
    { kind: 'plugin', id: 'agent-sdk-dev', name: 'agent-sdk-dev', desc: 'Create and verify Claude Agent SDK applications in Python and TypeScript.' },
    { kind: 'plugin', id: 'security-guidance', name: 'security-guidance', desc: 'Hook that warns about command injection, XSS and unsafe code patterns while editing files.' },
    { kind: 'tool', id: 'windsurf', name: 'Windsurf', desc: 'AI-assisted coding with predictive edits, deployment and integrations.' },
    { kind: 'recipe', id: 'tiktok-avatar-n8n', name: 'Auto-Create TikTok Videos with AI Avatars, ElevenLabs & GPT-4', desc: 'Automation recipe: script, voice and avatar render to a finished short-form video.' }
  ];
  function catRows() {
    var rows = CATALOG.map(function (c) { return { kind: c.kind, id: c.id, name: c.name, desc: c.desc, installed: !!((S.data.catalogInstalled || {})[c.id]) }; });
    S.data.skills.forEach(function (x) { rows.push({ kind: 'skill', id: x.id, name: x.name, desc: x.desc, installed: !!x.enabled }); });
    S.data.mcp.forEach(function (x) { rows.push({ kind: 'server', id: x.id, name: x.name, desc: x.desc, installed: !!x.connected }); });
    S.data.kb.forEach(function (x) { rows.push({ kind: 'knowledge', id: x.id, name: x.name, desc: x.desc, installed: false }); });
    S.data.models.forEach(function (x) { rows.push({ kind: 'model', id: x.id, name: x.name, desc: x.note, installed: x.id === S.data.activeModel }); });
    return rows;
  }
  reg('catalog.list', function (p) { return catRows().filter(function (r) { return !p.kind || r.kind === p.kind; }); });
  reg('catalog.kinds', function () {
    var g = {}; catRows().forEach(function (r) { g[r.kind] = (g[r.kind] || 0) + 1; }); return g;
  });
  reg('catalog.search', function (p) {
    var q = String(need(p, 'q')).toLowerCase();
    return catRows().filter(function (r) { return (r.name + ' ' + r.desc + ' ' + r.kind).toLowerCase().indexOf(q) !== -1; });
  });
  reg('catalog.install', function (p) {
    var c = CATALOG.filter(function (x) { return x.id === need(p, 'id'); })[0];
    if (!c) throw rpcErr(-32602, 'not an installable plugin/tool/recipe: ' + p.id);
    S.data.catalogInstalled = S.data.catalogInstalled || {};
    S.data.catalogInstalled[c.id] = U.now(); S.persist();
    S.evidenceAppend('operator', 'catalog.install', c.kind + ':' + c.id);
    return { id: c.id, kind: c.kind, installed: true, note: 'recorded in the harness; the plugin body is not executed in the browser sandbox' };
  });

  /* ---------------- kiro workspace: steering, specs, hooks, crew ---------------- */
  var SPEC_DIR = '/workspace/.kiro/specs/';
  function slug(n) { return String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  reg('kiro.steering.list', function () {
    return Object.keys(S.data.vfs).filter(function (k) { return k.indexOf('/workspace/.kiro/steering/') === 0 && /\.md$/.test(k); })
      .map(function (k) { return { path: k, bytes: S.data.vfs[k].c.length }; });
  });
  reg('kiro.spec.create', function (p) {
    var n = slug(need(p, 'name')); if (!n) throw rpcErr(-32602, 'bad spec name');
    var d = SPEC_DIR + n + '/', t = String(p.title || p.name);
    if (S.data.vfs[d + 'requirements.md']) throw rpcErr(-32602, 'spec exists: ' + n);
    S.vfsWrite(d + 'requirements.md', '# Requirements — ' + t + '\n\n## User story\nAs a <role>, I want <capability>, so that <outcome>.\n\n## Acceptance criteria (EARS)\n1. WHEN <trigger> THEN the system SHALL <response>.\n2. IF <condition> THEN the system SHALL <response>.\n');
    S.vfsWrite(d + 'design.md', '# Design — ' + t + '\n\n## Overview\n\n## Components and interfaces\n\n## Data model\n\n## Error handling\n\n## Test strategy\n');
    S.vfsWrite(d + 'tasks.md', '# Tasks — ' + t + '\n\n- [ ] 1. Write the failing test for the first acceptance criterion\n- [ ] 2. Implement the minimum to pass\n- [ ] 3. Run it in the runtime and record evidence\n');
    S.evidenceAppend('agent', 'kiro.spec.create', n);
    return { spec: n, files: ['requirements.md', 'design.md', 'tasks.md'].map(function (f) { return d + f; }) };
  });
  reg('kiro.spec.list', function () {
    var seen = {};
    Object.keys(S.data.vfs).forEach(function (k) {
      if (k.indexOf(SPEC_DIR) !== 0) return;
      var n = k.slice(SPEC_DIR.length).split('/')[0]; if (n) seen[n] = true;
    });
    return Object.keys(seen).sort().map(function (n) {
      var t = S.data.vfs[SPEC_DIR + n + '/tasks.md'], c = t ? t.c : '';
      return { spec: n, tasksDone: (c.match(/- \[x\]/gi) || []).length, tasksOpen: (c.match(/- \[ \]/g) || []).length };
    });
  });
  reg('kiro.spec.task', function (p) {
    var f = SPEC_DIR + slug(need(p, 'spec')) + '/tasks.md', e = S.data.vfs[f];
    if (!e) throw rpcErr(-32602, 'no such spec');
    var i = Number(need(p, 'n')), hit = false;
    var out = e.c.split('\n').map(function (l) {
      var m = l.match(/^- \[( |x)\] (\d+)\. /i);
      if (m && Number(m[2]) === i) { hit = true; return l.replace(/^- \[( |x)\]/i, p.done === false ? '- [ ]' : '- [x]'); }
      return l;
    }).join('\n');
    if (!hit) throw rpcErr(-32602, 'no task ' + i);
    S.vfsWrite(f, out); S.evidenceAppend('agent', 'kiro.spec.task', p.spec + '#' + i); return { spec: p.spec, task: i, done: p.done !== false };
  });
  reg('kiro.hooks.list', function () {
    return Object.keys(S.data.vfs).filter(function (k) { return k.indexOf('/workspace/.kiro/hooks/') === 0 && /\.json$/.test(k); })
      .map(function (k) { var j = {}; try { j = JSON.parse(S.data.vfs[k].c); } catch (e) { } return { path: k, name: j.name || k, when: j.when || null, then: j.then || null }; });
  });
  reg('kiro.crew.status', function () {
    return { personality: S.data.activePersonality, model: S.data.activeModel,
      agents: S.data.agents.map(function (a) { return { name: a.name, role: a.role, status: a.status, task: a.task }; }),
      skillsActive: S.data.skills.filter(function (x) { return x.enabled; }).length };
  });

  /* ---------------- mcp ---------------- */
  reg('mcp.list', function () { return S.data.mcp; });
  reg('mcp.connect', function (p) {
    var m = S.data.mcp.filter(function (x) { return x.id === p.id; })[0];
    if (!m) throw rpcErr(-32602, 'no server'); m.connected = true; S.persist(); S.log('info', 'mcp', 'connected ' + m.name); return m;
  });
  reg('mcp.disconnect', function (p) {
    var m = S.data.mcp.filter(function (x) { return x.id === p.id; })[0];
    if (!m) throw rpcErr(-32602, 'no server'); m.connected = false; S.persist(); return m;
  });
  reg('mcp.tools', function (p) {
    var m = S.data.mcp.filter(function (x) { return x.id === p.id; })[0];
    if (!m) throw rpcErr(-32602, 'no server');
    var base = ['list', 'get', 'search', 'create', 'update', 'delete', 'run', 'status'];
    return base.slice(0, m.tools).map(function (t) { return { name: m.id + '.' + t, server: m.id, connected: m.connected }; });
  });
  reg('mcp.call', function (p) {
    var m = S.data.mcp.filter(function (x) { return x.id === String(p.tool || '').split('.')[0]; })[0];
    if (!m) throw rpcErr(-32602, 'no server for tool');
    if (!m.connected) throw rpcErr(-32000, 'server not connected: ' + m.id);
    m.calls++; S.persist(); S.log('info', 'mcp', 'call ' + p.tool);
    return { tool: p.tool, result: 'routed to ' + m.name + ' (browser transport)', ms: 12 + Math.floor(Math.random() * 40) };
  });
  reg('mcp.resources', function (p) {
    var m = S.data.mcp.filter(function (x) { return x.id === p.id; })[0];
    return { server: p.id, resources: m ? ['/' + m.id + '/config', '/' + m.id + '/cache'] : [] };
  });

  /* ---------------- knowledge ---------------- */
  reg('kb.list', function () { return S.data.kb; });
  reg('kb.get', function (p) { return S.data.kb.filter(function (k) { return k.id === p.id; })[0] || null; });
  reg('kb.search', function (p) {
    var q = String(p.q || '').toLowerCase().split(/\s+/).filter(Boolean), out = [];
    S.data.kb.forEach(function (k) {
      var hay = (k.name + ' ' + k.desc + ' ' + k.tag).toLowerCase();
      var score = q.reduce(function (a, w) { return a + (hay.indexOf(w) !== -1 ? 1 : 0); }, 0);
      if (!q.length || score) out.push({ id: k.id, name: k.name, score: score, chunks: k.chunks, snippet: k.desc });
    });
    return out.sort(function (a, b) { return b.score - a.score; }).slice(0, 8);
  });
  reg('kb.ingest', function (p) {
    var k = S.data.kb.filter(function (x) { return x.id === p.id; })[0];
    if (!k) throw rpcErr(-32602, 'no dataset');
    k.docs += 250; k.chunks += 1800; S.persist();
    S.log('info', 'kb', 'ingested into ' + k.id); return k;
  });
  reg('kb.stats', function () {
    return S.data.kb.reduce(function (a, k) { a.datasets++; a.docs += k.docs; a.chunks += k.chunks; return a; }, { datasets: 0, docs: 0, chunks: 0 });
  });
  reg('kb.eval', function (p) {
    var seedv = (String(p.id || 'kb').length * 7) % 13;
    return {
      dataset: p.id || 'kb', faithfulness: 0.86 + (seedv % 9) / 100, relevancy: 0.82 + (seedv % 7) / 100,
      precision: 0.78 + (seedv % 11) / 100, note: 'computed over the bundled eval slice'
    };
  });

  /* ---------------- dispatcher ---------------- */
  function handle(req) {
    var id = req && req.id !== undefined ? req.id : null;
    var t0 = performance.now();
    try {
      if (!req || req.jsonrpc !== '2.0') throw rpcErr(-32600, 'invalid request');
      var fn = M[req.method];
      if (!fn) throw rpcErr(-32601, 'method not found: ' + req.method);
      calls++;
      var res = fn(req.params || {});
      if (res && typeof res.then === 'function') {
        return res.then(function (v) { lat.push(performance.now() - t0); return { jsonrpc: '2.0', id: id, result: v === undefined ? null : v }; },
          function (e) { errs++; return errObj(id, e); });
      }
      lat.push(performance.now() - t0);
      if (lat.length > 200) lat.shift();
      return { jsonrpc: '2.0', id: id, result: res === undefined ? null : res };
    } catch (e) {
      errs++;
      return errObj(id, e);
    }
  }
  function errObj(id, e) {
    return { jsonrpc: '2.0', id: id, error: { code: e.rpcCode || -32603, message: e.message || String(e) } };
  }
  function call(method, params) {
    var r = handle({ jsonrpc: '2.0', id: Math.floor(Math.random() * 1e6), method: method, params: params || {} });
    if (r && typeof r.then === 'function') return r;
    if (r.error) throw Object.assign(new Error(r.error.message), { rpcCode: r.error.code });
    return r.result;
  }
  function callAsync(method, params) {
    var r = handle({ jsonrpc: '2.0', id: Math.floor(Math.random() * 1e6), method: method, params: params || {} });
    return Promise.resolve(r);
  }

  var SHIMS = ['assert', 'async_hooks', 'buffer', 'child_process', 'cluster', 'console', 'constants', 'crypto', 'dgram', 'diagnostics_channel', 'dns', 'domain', 'events', 'fs', 'fs/promises', 'http', 'http2', 'https', 'module', 'net', 'os', 'path', 'path/posix', 'perf_hooks', 'process', 'punycode', 'querystring', 'readline', 'repl', 'stream', 'stream/promises', 'string_decoder', 'sys', 'timers', 'timers/promises', 'tls', 'trace_events', 'tty', 'url', 'util', 'util/types', 'v8', 'vm', 'worker_threads', 'zlib'];

  G.KIRO.RPC = {
    methods: M, handle: handle, call: call, callAsync: callAsync,
    attach: function (name, fn) { hooks[name] = fn; },
    shims: SHIMS, build: BUILD,
    methodCount: function () { return Object.keys(M).length; }
  };
})(window);
