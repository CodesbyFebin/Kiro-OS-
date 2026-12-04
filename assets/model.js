/* KIRO OS — model engine
   Owns the inference worker (WebGPU), the labelled local stub, token metering
   and the streaming chat path. Nothing downloads until load() is called. */
(function (G) {
  'use strict';
  var S = G.KIRO.Store, R = G.KIRO.RPC;

  var M = {
    worker: null,
    state: 'unloaded',       // unloaded | probing | downloading | ready | error
    pct: 0, bytes: 0, backend: '', note: '',
    modelId: null,
    stream: null,
    stats: { in: 0, out: 0, calls: 0, tokensPerSec: 0 },
    listeners: {},

    on: function (ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); return this; },
    emit: function (ev, p) { (this.listeners[ev] || []).forEach(function (f) { try { f(p); } catch (e) { console.error(e); } }); },

    spec: function (id) {
      var m = S.data.models.filter(function (x) { return x.id === (id || S.data.activeModel); })[0];
      return m || S.data.models[0];
    },

    workerCode: function () {
      var inline = G.__KIRO_INLINE && G.__KIRO_INLINE.inference;
      return inline || null;
    },

    spawn: function () {
      var self = this;
      if (this.worker) return this.worker;
      var url;
      var inline = this.workerCode();
      if (inline) url = URL.createObjectURL(new Blob([inline], { type: 'text/javascript' }));
      else url = 'workers/inference.js';
      var w = new Worker(url);
      w.onmessage = function (e) {
        var m = e.data || {};
        if (m.type === 'status') {
          self.state = m.state; self.pct = m.pct || self.pct; self.bytes = m.bytes || 0;
          self.backend = m.backend || self.backend; self.note = m.note || '';
          self.emit('status', m);
        } else if (m.type === 'progress') {
          self.pct = m.pct || 0; self.emit('progress', m);
        } else if (m.type === 'token') {
          self.emit('token', m);
        } else if (m.type === 'done') {
          self.emit('done', m);
        } else if (m.type === 'ready') {
          self.state = 'ready'; self.pct = 100; self.backend = m.backend || self.backend;
          S.log('info', 'model', 'weights ready on ' + (m.backend || 'webgpu'));
          self.emit('ready', m);
        } else if (m.type === 'error') {
          self.state = 'error'; self.note = m.message;
          self.emit('error', m);
        }
      };
      w.onerror = function (e) {
        self.state = 'error'; self.note = e.message || 'worker error';
        self.emit('error', { message: self.note });
      };
      this.worker = w;
      return w;
    },

    status: function () {
      return {
        state: this.state, pct: this.pct, bytes: this.bytes, backend: this.backend,
        note: this.note, model: this.spec().name, id: this.spec().id,
        webgpu: !!(G.navigator && G.navigator.gpu), stats: this.stats
      };
    },

    /* the operator pressed Download — this is the only path that fetches weights */
    load: function (id) {
      var self = this, spec = this.spec(id);
      if (spec.id === 'local-stub') { this.state = 'ready'; this.backend = 'no weights (stub)'; this.emit('status', this.status()); return Promise.resolve(this.status()); }
      if (spec.key) {
        var key = (S.data.keys || {})[spec.id];
        if (!key) return Promise.reject(new Error(spec.name + ' needs an API key. Add one in Settings → Models, or switch to WebGPU Local (1.5B).'));
      }
      if (!G.navigator.gpu) {
        this.state = 'error'; this.note = 'WebGPU is not exposed in this browser (Chrome 113+ required). The Local Stub stays available.';
        this.emit('status', this.status());
        return Promise.reject(new Error(this.note));
      }
      this.modelId = spec.id;
      var w = this.spawn();
      this.state = 'probing'; this.pct = 0; this.emit('status', this.status());
      S.log('info', 'model', 'downloading ' + spec.repo + ' (' + spec.size + ', ' + spec.quant + ')');
      return new Promise(function (res, rej) {
        var settled = false;
        function ok() { if (!settled) { settled = true; res(self.status()); } }
        function bad(e) { if (!settled) { settled = true; rej(new Error(e.message || String(e))); } }
        self.on('ready', ok);
        self.on('error', bad);
        w.postMessage({ type: 'load', model: spec.repo });
        setTimeout(function () { if (self.state === 'downloading') self.emit('progress', { pct: self.pct, state: 'downloading' }); }, 400);
      });
    },

    unload: function () {
      if (this.worker) this.worker.postMessage({ type: 'unload' });
      this.state = 'unloaded'; this.pct = 0; this.emit('status', this.status());
    },

    countTokens: function (text) {
      var s = String(text || '');
      return Math.max(1, Math.round(s.length / 3.6));
    },

    /* streaming chat: WebGPU when ready, labelled stub otherwise */
    chat: function (opts) {
      var self = this;
      var messages = opts.messages || [];
      var onToken = opts.onToken || function () { };
      var last = messages[messages.length - 1] || { content: '' };
      var personality = S.personality();
      var spec = this.spec();
      var tin = this.countTokens(messages.map(function (m) { return m.content; }).join('\n'));
      var t0 = performance.now(), tout = 0;

      function finish(full, engine, extra) {
        if (!tout) tout = self.countTokens(full);
        var secs = Math.max(0.001, (performance.now() - t0) / 1000);
        self.stats.in += tin; self.stats.out += tout; self.stats.calls++;
        self.stats.tokensPerSec = Math.round((tout / secs) * 10) / 10;
        var cost = (tin / 1000) * spec.costIn + (tout / 1000) * spec.costOut;
        S.touchSession(opts.sessionId, tin, tout, cost);
        S.evidenceAppend('model', 'model.call', spec.id + ' · ' + tout + ' tok');
        var out = Object.assign({ text: full, engine: engine, tokensIn: tin, tokensOut: tout, ms: Math.round(performance.now() - t0), cost: cost }, extra || {});
        if (opts.onDone) opts.onDone(out);
        return out;
      }

      if (this.state === 'ready' && this.worker && spec.id !== 'local-stub') {
        var id = 'g' + Date.now();
        var full = '';
        var done = new Promise(function (res, rej) {
          function onTok(m) { if (m.id !== id) return; full += m.text; tout += self.countTokens(m.text); onToken(m.text); }
          function onDone(m) { if (m.id !== id) return; off(); res(finish(full || m.text, 'webgpu')); }
          function onErr(m) { off(); rej(new Error(m.message)); }
          function off() { self.off('token', onTok); self.off('done', onDone); self.off('error', onErr); }
          self.on('token', onTok); self.on('done', onDone); self.on('error', onErr);
          setTimeout(function () { off(); rej(new Error('inference timed out after 120s')); }, 120000);
        });
        this.worker.postMessage({
          type: 'generate', id: id, max_new_tokens: opts.max || 320,
          messages: [{ role: 'system', content: personality.prompt }].concat(messages)
        });
        return done;
      }
      if ((spec.id === 'ollama-local' || opts.ollama) && typeof fetch === 'function') {
        var ollamaUrl = (S.data.keys && S.data.keys.ollamaUrl) || 'http://127.0.0.1:11434/api/chat';
        return fetch(ollamaUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: (S.data.keys && S.data.keys.ollamaModel) || 'qwen2.5-coder:1.5b',
            messages: [{ role: 'system', content: personality.prompt }].concat(messages),
            stream: false
          })
        }).then(function (res) {
          if (!res.ok) throw new Error('Ollama HTTP ' + res.status);
          return res.json();
        }).then(function (data) {
          var reply = (data && data.message && data.message.content) ? data.message.content : '';
          if (!reply) throw new Error('Empty Ollama response');
          onToken(reply);
          return finish(reply, 'ollama');
        }).catch(function () {
          return self.stub({ messages: messages, last: last, personality: personality, onToken: onToken, finish: finish });
        });
      }
      return this.stub({ messages: messages, last: last, personality: personality, onToken: onToken, finish: finish });
    },

    /* deterministic offline planner — never claims to be a model with weights */
    stub: function (o) {
      var self = this, p = o.personality, q = String(o.last.content || '');
      var files = Object.keys(S.data.vfs).filter(function (k) { return k.indexOf('/workspace') === 0; }).slice(0, 6);
      var agents = S.data.agents.map(function (a) { return a.name; });
      var lines = [];
      var kind = /code|function|bug|fix|build|refactor|test|npm|error|implement/i.test(q) ? 'build'
        : /why|what|explain|summar|compare|research|source/i.test(q) ? 'research'
          : /cost|job|cron|node|gateway|log|deploy/i.test(q) ? 'ops' : 'general';

      lines.push('**' + p.name + ' · local stub (no weights downloaded)**');
      lines.push('');
      if (kind === 'build') {
        lines.push('Reading the workspace first. Files I can see: ' + files.map(function (f) { return '`' + f.replace('/workspace', '') + '`'; }).join(', ') + '.');
        lines.push('');
        lines.push('Plan:');
        lines.push('1. `file.read` the target module and the test beside it.');
        lines.push('2. Write the failing assertion in `src/test.js`, run it with `runtime.exec`, confirm it fails.');
        lines.push('3. Change the smallest thing that makes it pass, then re-run.');
        lines.push('4. `file.snapshot` before handing back, so the diff is reversible.');
        lines.push('');
        lines.push('I am not going to invent the diff. Press **Download** on WebGPU Local (1.5B) and I will write the code, not the plan.');
      } else if (kind === 'research') {
        var hits = R.call('kb.search', { q: q }) || [];
        lines.push('Retrieved ' + hits.length + ' corpora for "' + q.slice(0, 60) + '":');
        hits.slice(0, 4).forEach(function (h) { lines.push('- `' + h.id + '` — ' + h.chunks.toLocaleString() + ' chunks · ' + h.snippet.slice(0, 90)); });
        lines.push('');
        lines.push('I will not answer from memory. With no weights loaded the honest output is the retrieval set above; load the model to have it drafted and graded for faithfulness.');
      } else if (kind === 'ops') {
        var health = R.call('system.health', {});
        lines.push('Measured, not assumed: ' + health.status + '. ' + health.nodesUp + '/' + health.nodes + ' nodes up, ' + health.cronFailing + ' cron job failing.');
        var nxt = R.call('cron.next', {});
        lines.push('');
        lines.push('Next jobs: ' + nxt.map(function (c) { return '`' + c.name + '` in ' + Math.max(0, Math.round((c.next - Date.now()) / 60000)) + 'm'; }).join(', ') + '.');
        lines.push('');
        lines.push('Cost today is ' + G.KIRO.money(S.costToday()) + ' against a ' + G.KIRO.money(S.data.budget.daily) + ' ceiling.');
      } else {
        lines.push('Session is bound to **' + p.name + '** (' + agents.join(', ') + '), model entry `' + S.data.activeModel + '`.');
        lines.push('');
        lines.push('With no weights in the tab I can still drive the harness: ' + R.methodCount() + ' JSON-RPC methods, the virtual filesystem, the runtime worker and the cron scheduler are all live.');
        lines.push('');
        lines.push('Say "boot the runtime" and I will run `node src/index.js` through the worker, or press Download in the model picker to put Qwen2.5-Coder 1.5B on the GPU.');
      }
      var text = lines.join('\n');
      var words = text.split(/(\s+)/);
      var acc = '', i = 0, tout = 0;
      return new Promise(function (res) {
        (function tick() {
          if (i >= words.length) { res(o.finish(acc, 'stub', { label: 'local stub — no weights' })); return; }
          var chunk = words.slice(i, i + 3).join('');
          i += 3; acc += chunk; tout += self.countTokens(chunk);
          o.onToken(chunk);
          setTimeout(tick, 16);
        })();
      });
    }
  };

  G.KIRO.Model = M;

  /* wire the RPC hooks the shell and sandboxes call through */
  R.attach('modelLoad', function (id) { return M.load(id); });
  R.attach('modelUnload', function () { M.unload(); });
  R.attach('modelStatus', function () { return M.status(); });
  R.attach('modelProgress', function () { return { pct: M.pct, state: M.state, bytes: M.bytes }; });
  R.attach('chat', function (p) { return M.chat(p); });
})(window);
