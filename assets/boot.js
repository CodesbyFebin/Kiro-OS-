/* KIRO OS — allocation sequence
   A short CLI hand-off: identity, workspace, runtime, model, crew, policy,
   evidence, nodes. Skippable with a click, Enter or Escape. */
(function (G) {
  'use strict';
  var K = G.KIRO;

  K.Boot = {
    run: function (opts) {
      var boot = document.getElementById('boot');
      var log = document.getElementById('bootlog');
      var bar = document.querySelector('.boot-bar i');
      var pctEl = document.getElementById('boot-pct');
      var stepEl = document.getElementById('boot-step');
      var skip = document.getElementById('boot-skip');
      if (!boot) { opts.done && opts.done(); return; }

      var lines = opts.lines || [];
      var i = 0, finished = false, timers = [];
      var t0 = Date.now();

      function finish() {
        if (finished) return;
        finished = true;
        timers.forEach(clearTimeout);
        bar.style.width = '100%';
        if (pctEl) pctEl.textContent = '100%';
        if (stepEl) stepEl.textContent = 'handover';
        setTimeout(function () {
          boot.classList.add('gone');
          setTimeout(function () { boot.style.display = 'none'; }, 520);
          opts.done && opts.done();
        }, 260);
      }

      function typeLine(line) {
        var row = document.createElement('div');
        log.appendChild(row);
        var text = line.t || '';
        if (line.ok !== undefined) {
          var pre = document.createElement('span');
          pre.textContent = text;
          pre.className = 'dim';
          row.appendChild(pre);
          var ok = document.createElement('span');
          ok.className = 'ok';
          ok.textContent = line.ok;
          row.appendChild(ok);
          return;
        }
        if (line.cls) row.className = line.cls;
        // reveal character by character for the CLI feel, capped so long lines stay quick
        var n = 0, chunk = Math.max(2, Math.ceil(text.length / 26));
        (function reveal() {
          if (finished) return;
          n += chunk;
          row.textContent = text.slice(0, n);
          if (n < text.length) timers.push(setTimeout(reveal, 8));
        })();
      }

      function step() {
        if (finished) return;
        if (i >= lines.length) { finish(); return; }
        typeLine(lines[i]);
        i++;
        var pct = Math.min(99, Math.round((i / lines.length) * 100));
        bar.style.width = pct + '%';
        if (pctEl) pctEl.textContent = pct + '%';
        if (stepEl && lines[i - 1] && lines[i - 1].t) {
          var m = /^› (\w+)/.exec(lines[i - 1].t);
          if (m) stepEl.textContent = m[1];
        }
        while (log.children.length > 16) log.removeChild(log.firstChild);
        timers.push(setTimeout(step, lines[i - 1] && lines[i - 1].ok !== undefined ? 170 : 210));
      }

      skip.onclick = finish;
      boot.addEventListener('click', function (e) { if (e.target === boot) finish(); });
      document.addEventListener('keydown', function onKey(e) {
        if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') {
          finish();
          document.removeEventListener('keydown', onKey);
        }
      });
      timers.push(setTimeout(step, 180));
      // hard stop: never hold the harness hostage
      timers.push(setTimeout(finish, 12000));
      K.bootStartedAt = t0;
    }
  };
})(window);
