/* KIRO OS — shell
   Menubar, sidebar, dock, macOS-style windows, runtime worker bridge and the
   iframe bridge every sandbox section speaks through. */
(function (G) {
  'use strict';
  var K = G.KIRO, S = K.Store, R = K.RPC, M = K.Model;

  var SECTIONS = [
    { id: 'dashboard', name: 'Sessions', ic: '◈', file: 'sandboxes/dashboard.html', w: 1180, h: 720, grp: 'workspace', desc: 'sessions, chat, cost, skills, cron, logs' },
    { id: 'ide', name: 'IDE', ic: '⌨', file: 'sandboxes/ide.html', w: 1140, h: 700, grp: 'workspace', desc: 'file tree, editor, run' },
    { id: 'cli', name: 'CLI', ic: '❯', file: 'sandboxes/cli.html', w: 900, h: 560, grp: 'workspace', desc: 'kirosh over the runtime' },
    { id: 'browser', name: 'Browser', ic: '◐', file: 'sandboxes/browser.html', w: 1000, h: 640, grp: 'agents', desc: 'agent browser + web suite' },
    { id: 'mobile', name: 'Mobile', ic: '▤', file: 'sandboxes/mobile.html', w: 420, h: 760, grp: 'agents', desc: 'phone harness' },
    { id: 'crew', name: 'Crew', ic: '⚑', file: 'sandboxes/crew.html', w: 1060, h: 660, grp: 'agents', desc: 'agents, personalities, skills' },
    { id: 'evidence', name: 'Evidence', ic: '⛓', file: 'sandboxes/evidence.html', w: 980, h: 620, grp: 'governance', desc: 'hash chain, policy, approvals' },
    { id: 'registry', name: 'Registry', ic: '⛁', file: 'sandboxes/registry.html', w: 980, h: 640, grp: 'runtime', desc: 'npm cache + shims' },
    { id: 'knowledge', name: 'Knowledge', ic: '❖', file: 'sandboxes/knowledge.html', w: 1020, h: 660, grp: 'runtime', desc: 'RAG corpora + eval' },
    { id: 'mcp', name: 'MCP', ic: '⌬', file: 'sandboxes/mcp.html', w: 980, h: 640, grp: 'runtime', desc: 'servers + tools' },
    { id: 'settings', name: 'Settings', ic: '⚙', file: 'sandboxes/settings.html', w: 940, h: 660, grp: 'governance', desc: 'models, keys, budget, build' }
  ];
  var GRP = { workspace: 'Workspace', agents: 'Agents', runtime: 'Runtime', governance: 'Governance' };
  var open = {}, zTop = 200, seq = 0;

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = safeHtml(html);
    return e;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function safeHtml(raw){return String(raw==null?'':raw).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi,'').replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,'').replace(/javascript:/gi,'blocked:');}

  function toast(msg, kind) {
    var t = el('div', 'toast ' + (kind || ''), esc(msg));
    document.getElementById('toasts').appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; t.style.transform = 'translateY(6px)'; t.style.transition = 'all .3s'; }, 3200);
    setTimeout(function () { t.remove(); }, 3600);
  }

  /* ---------------- runtime worker bridge ---------------- */
  var rt = { worker: null, ready: false, jobs: {}, shims: [] };
  function spawnRuntime() {
    if (rt.worker) return rt.worker;
    var inline = G.__KIRO_INLINE && G.__KIRO_INLINE.runtime;
    var url = inline ? URL.createObjectURL(new Blob([inline], { type: 'text/javascript' })) : 'workers/runtime.js';
    var w = new Worker(url);
    w.onmessage = function (e) {
      var m = e.data || {}, job = rt.jobs[m.id];
      if (m.type === 'ready') { rt.ready = true; rt.shims = m.modules || []; S.log('info', 'runtime', 'worker up, ' + m.shims + ' shims'); }
      if (job) {
        if (m.type === 'stdout') { job.stdout(m.chunk); return; }
        if (m.type === 'result') { delete rt.jobs[m.id]; job.resolve(m); return; }
        if (m.type === 'error') { delete rt.jobs[m.id]; job.reject(new Error(m.message)); return; }
        if (m.type === 'snapshot') { delete rt.jobs[m.id]; job.resolve(m.vfs); return; }
        if (m.type === 'clear') { job.clear && job.clear(); return; }
      }
    };
    w.onerror = function (e) { S.log('err', 'runtime', 'worker error: ' + (e.message || 'unknown')); };
    rt.worker = w;
    w.postMessage({ type: 'init', base: location.href, vfs: S.data.vfs, registry: G.__KIRO_INLINE ? G.__KIRO_INLINE.registry : null });
    return w;
  }
  function rtSend(msg, onStdout) {
    return new Promise(function (res, rej) {
      var id = 'j' + (++seq);
      rt.jobs[id] = { resolve: res, reject: rej, stdout: onStdout || function () { } };
      spawnRuntime().postMessage(Object.assign({ id: id }, msg));
      setTimeout(function () { if (rt.jobs[id]) { delete rt.jobs[id]; rej(new Error('runtime timed out after 30s')); } }, 30000);
    });
  }

  R.attach('exec', function (code, filename, onStdout) {
    return rtSend({ type: 'exec', code: code, filename: filename }, onStdout);
  });
  R.attach('npm', function (pkg, onStdout) {
    return rtSend({ type: 'npm', pkg: pkg }, onStdout).then(function (r) {
      var list = S.data.npmInstalled = S.data.npmInstalled || [];
      if (!list.some(function (x) { return x.name === r.npm.name; })) list.push(r.npm);
      S.persist(); S.log('info', 'npm', 'installed ' + r.npm.name + '@' + r.npm.version + ' via ' + r.npm.source);
      return r.npm;
    });
  });

  /* ---------------- windows ---------------- */
  function openSection(id) {
    var sec = SECTIONS.filter(function (s) { return s.id === id; })[0];
    if (!sec) return null;
    if (open[id]) { focus(id); return open[id]; }
    var stage = document.getElementById('stage');
    var maxW = stage.clientWidth - 24, maxH = stage.clientHeight - 24;
    var w = Math.min(sec.w, maxW), h = Math.min(sec.h, maxH);
    var n = Object.keys(open).length;
    var x = Math.max(8, Math.min(maxW - w, 14 + n * 26));
    var y = Math.max(8, Math.min(maxH - h, 10 + n * 22));
    if (maxW < 620) { x = 4; y = 4; w = maxW - 8; h = maxH - 8; }

    var win = el('div', 'win');
    win.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px';
    win.dataset.id = id;
    win.innerHTML =
      '<div class="win-bar">' +
      '<div class="lights"><button class="light r" data-a="close" title="close"></button>' +
      '<button class="light y" data-a="min" title="hide"></button>' +
      '<button class="light g" data-a="max" title="fill"></button></div>' +
      '<div class="win-title"><b>' + esc(sec.name) + '</b><span>' + esc(sec.desc) + '</span></div>' +
      '<div class="win-actions"><button data-a="reload" title="reload sandbox">⟳</button><button data-a="max" title="fill">⤢</button></div>' +
      '</div><div class="win-body"></div><div class="win-grip"></div>';

    var frame = document.createElement('iframe'); frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals allow-popups allow-downloads');
    frame.setAttribute('title', sec.name + ' sandbox');
    frame.setAttribute('allow', 'clipboard-write');
    var inline = G.__KIRO_INLINE && G.__KIRO_INLINE.sandboxes && G.__KIRO_INLINE.sandboxes[id];
    if (inline) frame.srcdoc = inline; else frame.src = sec.file;
    win.querySelector('.win-body').appendChild(frame);
    stage.appendChild(win);

    open[id] = { el: win, frame: frame, sec: sec };
    focus(id);
    bindWindow(win, id);
    syncRail();
    return open[id];
  }

  function focus(id) {
    var w = open[id]; if (!w) return;
    Object.keys(open).forEach(function (k) { open[k].el.classList.remove('focus'); });
    w.el.classList.add('focus');
    w.el.style.zIndex = ++zTop;
    if (w.el.style.display === 'none') w.el.style.display = 'flex';
  }

  function closeSection(id) {
    var w = open[id]; if (!w) return;
    w.el.remove(); delete open[id]; syncRail();
  }

  function bindWindow(win, id) {
    var bar = win.querySelector('.win-bar');
    var drag = null;
    bar.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      var r = win.getBoundingClientRect(), st = document.getElementById('stage').getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, ox: r.left - st.left, oy: r.top - st.top };
      win.setPointerCapture(e.pointerId);
      focus(id);
    });
    bar.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var st = document.getElementById('stage');
      var x = Math.max(-40, Math.min(st.clientWidth - 120, e.clientX - drag.dx - st.getBoundingClientRect().left));
      var y = Math.max(0, Math.min(st.clientHeight - 40, e.clientY - drag.dy - st.getBoundingClientRect().top));
      win.style.left = x + 'px'; win.style.top = y + 'px';
    });
    bar.addEventListener('pointerup', function () { drag = null; });

    var grip = win.querySelector('.win-grip'), rs = null;
    grip.addEventListener('pointerdown', function (e) {
      rs = { x: e.clientX, y: e.clientY, w: win.offsetWidth, h: win.offsetHeight };
      grip.setPointerCapture(e.pointerId); e.preventDefault();
    });
    grip.addEventListener('pointermove', function (e) {
      if (!rs) return;
      win.style.width = Math.max(360, rs.w + (e.clientX - rs.x)) + 'px';
      win.style.height = Math.max(240, rs.h + (e.clientY - rs.y)) + 'px';
    });
    grip.addEventListener('pointerup', function () { rs = null; });

    win.addEventListener('pointerdown', function () { focus(id); }, true);
    win.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return;
      var a = b.dataset.a;
      if (a === 'close') closeSection(id);
      if (a === 'min') { win.style.display = 'none'; syncRail(); }
      if (a === 'max') win.classList.toggle('max');
      if (a === 'reload') { var f = open[id].frame; if (G.__KIRO_INLINE) f.srcdoc = f.srcdoc; else f.src = f.src; }
    });
  }

  /* ---------------- sidebar / dock ---------------- */
  function buildRail() {
    var sb = document.getElementById('sidebar');
    sb.innerHTML = '';
    var groups = {};
    SECTIONS.forEach(function (s) { (groups[s.grp] = groups[s.grp] || []).push(s); });
    Object.keys(groups).forEach(function (g) {
      sb.appendChild(el('div', 'sb-title', GRP[g] || g));
      groups[g].forEach(function (s) {
        var b = el('button', 'sb-item');
        b.dataset.sec = s.id;
        b.innerHTML = '<span class="ic">' + s.ic + '</span><span>' + esc(s.name) + '</span><span class="cnt"></span>';
        b.onclick = function () { openSection(s.id); };
        sb.appendChild(b);
      });
    });
    var foot = el('div', 'sb-foot');
    foot.innerHTML = 'build <b id="sb-build"></b><br><span id="sb-rpc"></span><br><span id="sb-shims"></span>';
    sb.appendChild(foot);
    document.getElementById('sb-build').textContent = '1.6.0 · 2026-12-04';
    document.getElementById('sb-rpc').textContent = R.methodCount() + ' rpc methods';
    document.getElementById('sb-shims').textContent = R.shims.length + ' node shims';
    syncRail();
  }

  function syncRail() {
    document.querySelectorAll('.sb-item').forEach(function (b) {
      b.classList.toggle('on', !!open[b.dataset.sec]);
      var c = b.querySelector('.cnt');
      if (!c) return;
      var id = b.dataset.sec;
      c.textContent = id === 'dashboard' ? S.data.sessions.length
        : id === 'crew' ? S.data.agents.length
          : id === 'knowledge' ? S.data.kb.length
            : id === 'mcp' ? S.data.mcp.filter(function (m) { return m.connected; }).length + '/' + S.data.mcp.length
              : id === 'evidence' ? S.data.evidence.length
                : id === 'registry' ? (S.data.npmInstalled || []).length : '';
    });
    document.querySelectorAll('.dock-i').forEach(function (d) {
      d.classList.toggle('run', !!open[d.dataset.sec]);
    });
  }

  function buildDock() {
    var dock = document.getElementById('dock');
    dock.innerHTML = '';
    SECTIONS.forEach(function (s, i) {
      var b = el('button', 'dock-i', '<span class="ico">' + s.ic + '</span><span class="lbl">' + esc(s.name) + '</span>');
      b.dataset.sec = s.id;
      b.title = s.name + ' — ' + s.desc;
      b.onclick = function () { openSection(s.id); };
      dock.appendChild(b);
      if (i === 2 || i === 5 || i === 7) dock.appendChild(el('div', 'dock-sep'));
    });
  }

  /* ---------------- menubar ---------------- */
  function buildMenubar() {
    var mb = document.getElementById('menubar');
    mb.innerHTML =
      '<div class="mb-logo"><span class="orb"></span>KIRO OS</div>' +
      '<button class="mb-item" data-menu="personality">Personality</button>' +
      '<button class="mb-item" data-menu="model">Model</button>' +
      '<button class="mb-item" data-menu="runtime">Runtime</button>' +
      '<button class="mb-item" data-menu="help">Help</button>' +
      '<div class="mb-right">' +
      '<span class="mb-chip" id="mb-model"><span class="dot idle"></span><span>model</span></span>' +
      '<span class="mb-chip" id="mb-rpc"><span class="dot" style="background:var(--teal)"></span><span>rpc</span></span>' +
      '<span class="mb-chip" id="mb-nodes"><span class="dot"></span><span>nodes</span></span>' +
      '<span id="mb-clock" class="mono" style="font-size:11px"></span>' +
      '</div>';
    mb.querySelectorAll('[data-menu]').forEach(function (b) {
      b.onclick = function () { menuAction(b.dataset.menu); };
    });
    setInterval(function () {
      var d = new Date();
      document.getElementById('mb-clock').textContent =
        d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + '  ' +
        String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' IST';
    }, 1000);
    syncChips();
    S.on('change', syncChips);
    M.on('status', syncChips);
    M.on('progress', syncChips);
  }

  function syncChips() {
    var st = M.status();
    var mEl = document.getElementById('mb-model');
    if (!mEl) return;
    var spec = M.spec();
    var dotCls = st.state === 'ready' ? '' : st.state === 'error' ? 'err' : st.state === 'downloading' || st.state === 'probing' ? 'warn' : 'idle';
    mEl.innerHTML = '<span class="dot ' + dotCls + '"></span><span>' + esc(spec.short) +
      (st.state === 'downloading' ? ' ' + st.pct + '%' : st.state === 'ready' ? ' ready' : '') + '</span>';
    document.getElementById('mb-rpc').innerHTML = '<span class="dot" style="background:var(--teal)"></span><span>' + R.methodCount() + ' rpc</span>';
    var h = R.call('node.health', {});
    document.getElementById('mb-nodes').innerHTML = '<span class="dot' + (h.up === h.total ? '' : ' warn') + '"></span><span>' + h.up + '/' + h.total + ' nodes</span>';
  }

  function menuAction(which) {
    if (which === 'personality') {
      var p = S.personality();
      var next = S.data.personalities[(S.data.personalities.findIndex(function (x) { return x.id === p.id; }) + 1) % S.data.personalities.length];
      R.call('personality.apply', { id: next.id });
      toast('personality → ' + next.name + ' (' + next.agents.length + ' agents)', 'ok');
      refreshFrames();
    } else if (which === 'model') {
      openSection('settings');
    } else if (which === 'runtime') {
      spawnRuntime();
      toast('runtime worker: ' + (rt.ready ? 'ready, ' + rt.shims.length + ' shims' : 'booting…'));
      R.callAsync('runtime.exec', { code: "const path=require('path');console.log('join:', path.join('/a','b','..','c'));console.log('vfs files:', require('fs').readdirSync('/workspace').length);module.exports={ok:true}", filename: '/workspace/boot-check.js' })
        .then(function (r) {
          if (r.error) toast(r.error.message, 'err');
          else toast('runtime.exec ok — ' + (r.result && r.result.exports ? JSON.stringify(r.result.exports) : 'ran'), 'ok');
        });
    } else {
      openSection('dashboard');
      toast('rpc: ' + R.methodCount() + ' methods · build ' + R.build);
    }
  }

  function refreshFrames() {
    Object.keys(open).forEach(function (id) {
      var f = open[id].frame;
      try { if (f.contentWindow && f.contentWindow.KIRO_ON_STORE) f.contentWindow.KIRO_ON_STORE(); } catch (e) { }
    });
  }

  /* ---------------- public shell API (used by sandboxes) ---------------- */
  K.Shell = {
    sections: SECTIONS,
    open: openSection,
    close: closeSection,
    toast: toast,
    refresh: refreshFrames,
    runtime: function () { return { worker: spawnRuntime(), ready: rt.ready, shims: rt.shims }; },
    exec: function (code, filename, onStdout) { return rtSend({ type: 'exec', code: code, filename: filename }, onStdout); },
    onStore: function (fn) { S.on('*', fn); }
  };

  /* ---------------- boot ---------------- */
  function boot() {
    buildMenubar(); buildRail(); buildDock();
    spawnRuntime();
    M.on('progress', function () { syncChips(); });
    S.log('info', 'shell', 'KIRO OS ' + R.build + ' shell mounted');

    var p = S.personality();
    K.Boot.run({
      lines: [
        { t: 'KIRO OS — allocating your browser harness', cls: 'hi' },
        { t: 'build ' + R.build + ' · ' + R.methodCount() + ' json-rpc methods · ' + R.shims.length + ' node shims' },
        { t: '' },
        { t: '› identity      ', ok: 'personality ' + p.name + ' (' + p.agents.length + ' agents)' },
        { t: '› workspace     ', ok: 'vfs mounted at /workspace · ' + Object.keys(S.data.vfs).length + ' files' },
        { t: '› runtime       ', ok: 'browser-native node 20 · worker up' },
        { t: '› model         ', ok: M.spec().name + ' · ' + M.spec().size + ' · ' + M.spec().needs },
        { t: '› crew          ', ok: S.data.agents.length + ' agents · ' + S.data.skills.filter(function (s) { return s.enabled; }).length + ' skills active' },
        { t: '› policy        ', ok: S.data.policy.map(function (x) { return x.kind + ':' + x.rules.length; }).join(' ') },
        { t: '› evidence      ', ok: 'hash chain · ' + S.data.evidence.length + ' entries · head ' + (R.call('evidence.head', {}).head || '—') },
        { t: '› nodes         ', ok: R.call('node.health', {}).up + '/' + S.data.nodes.length + ' reachable' },
        { t: '' },
        { t: 'handing over the harness', cls: 'ok' }
      ],
      done: function () {
        openSection('dashboard');
        toast('harness ready — press Download in Settings → Models to put 1.5B on the GPU', 'ok');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);
