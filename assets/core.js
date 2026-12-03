/* KIRO OS — core store
   Single source of truth for personalities, sessions, agents, skills, cron,
   nodes, cost, gateway logs, evidence chain, policy, knowledge bases, MCP
   servers, models and the virtual filesystem. Persisted to localStorage. */
(function (G) {
  'use strict';
  var KEY = 'kiro-os.v1';

  var uid = function (p) {
    return (p || 'id') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  };
  var now = function () { return Date.now(); };
  var iso = function (t) { return new Date(t || now()).toISOString(); };
  var hhmm = function (t) {
    var d = new Date(t || now());
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };
  /* FNV-1a — short stable hash for the evidence chain */
  function hash(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function money(n) { return '$' + (Math.round(n * 100) / 100).toFixed(2); }
  function nfmt(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + 'k';
    return String(n);
  }

  /* ---------------- personalities ---------------- */
  var PERSONALITIES = [
    {
      id: 'kiro-dev', name: 'Kiro Dev', tag: 'build', accent: '#a878ff',
      blurb: 'Full-stack build agent. Owns the IDE, the VFS and the npm graph.',
      model: 'webgpu-local-1.5b',
      prompt: 'You are Kiro Dev, a build agent inside KIRO OS. You read the virtual filesystem before you write to it, prefer small verified diffs, and never claim a command passed without its output. Cite file paths as /workspace/... .',
      workspace: {
        'SOUL.md': '# SOUL — Kiro Dev\n\nI build things that run.\n\n- I read before I write.\n- I keep diffs small and reversible.\n- I never say "it works" without a run behind it.\n- I leave the workspace cleaner than I found it.\n',
        'MEMORY.md': '# MEMORY — Kiro Dev\n\n## Standing facts\n- Runtime is browser-native Node 20 (VFS + shims). No host shell.\n- npm resolves through the CDN, then the local registry cache.\n- WebGPU Local (1.5B) is the default model when no key is present.\n\n## Open threads\n- Wire the service-worker bridge for virtual dev servers.\n',
        'AGENTS.md': '# AGENTS\n\n| agent | role | model |\n|---|---|---|\n| kiro-dev | build | webgpu-local-1.5b |\n| reviewer | diff review | glm-5 |\n',
        'package.json': '{\n  "name": "kiro-workspace",\n  "version": "0.1.0",\n  "type": "module",\n  "scripts": { "dev": "node src/index.js", "test": "node src/test.js" },\n  "dependencies": { "ms": "^2.1.3", "nanoid": "^5.0.7" }\n}\n',
        'src/index.js': "const path = require('path');\nconst fs = require('fs');\n\nfunction main() {\n  const dir = path.join('/workspace', 'notes');\n  fs.mkdirSync(dir, { recursive: true });\n  fs.writeFileSync(path.join(dir, 'boot.md'), '# booted at ' + new Date().toISOString());\n  console.log('workspace ready:', fs.readdirSync(dir));\n  return { ok: true };\n}\n\nmodule.exports = { main };\nmain();\n",
        'src/test.js': "const assert = require('assert');\nconst path = require('path');\n\nassert.equal(path.join('a', 'b', '../c'), 'a/c');\nconsole.log('2 assertions passed');\n",
        'notes/todo.md': '- [x] boot KIRO OS\n- [ ] attach service worker bridge\n- [ ] publish workspace snapshot\n',
        '.kiro/steering/product.md': '# Product\n\nKIRO OS is a browser-native agentic harness. One workspace, many agents, isolated execution, verifiable outcomes.\n',
        '.kiro/steering/tech.md': '# Tech\n\n- Runtime: browser-native Node 20 (VFS + shims), worker-isolated\n- Inference: WebGPU Local (Qwen2.5-Coder 1.5B q4) or the labelled stub\n- No claim of done without a run behind it\n',
        '.kiro/hooks/on-save-test.json': '{\n  "name": "test on save",\n  "when": "fs:write src/**/*.js",\n  "then": "node src/test.js"\n}\n',
        '.kiro/policy.json': '{\n  "allow": ["fs:read", "fs:write", "npm:install", "net:esm.sh"],\n  "deny": ["net:raw-socket", "proc:spawn-host"],\n  "approval": ["npm:install"]\n}\n'
      },
      agents: [
        { name: 'kiro-dev', role: 'build', status: 'running', task: 'Refactor module resolver' },
        { name: 'reviewer', role: 'diff review', status: 'idle', task: 'Queued: 2 diffs' }
      ],
      skills: ['repo-map', 'test-driven', 'diff-review', 'npm-resolve', 'vfs-snapshot']
    },
    {
      id: 'research', name: 'Research Node', tag: 'retrieval', accent: '#5fe0d4',
      blurb: 'RAG-first analyst. Owns the knowledge bases and citation discipline.',
      model: 'webgpu-local-1.5b',
      prompt: 'You are Research Node. Every claim carries a source id from the retrieved context. When retrieval returns nothing, you say so instead of answering from memory. You score faithfulness, answer relevancy and context precision on every run.',
      workspace: {
        'SOUL.md': '# SOUL — Research Node\n\nA claim without a source is a rumour.\n\n- Retrieve, then answer.\n- Quote the passage, then interpret it.\n- Name the gap when the corpus has nothing.\n',
        'MEMORY.md': '# MEMORY — Research Node\n\n## Corpus\n- open_ragbench (arXiv, 3k QA)\n- financial-rag-embedding (NVIDIA, 7k+ QA)\n- t2-ragbench (23k+ rows)\n\n## Eval\n- faithfulness gate at 0.86\n- hallucination set run before every release\n',
        'AGENTS.md': '# AGENTS\n\n| agent | role | model |\n|---|---|---|\n| retriever | hybrid search | local embed |\n| grader | RAGAS scoring | glm-5 |\n',
        'runs/eval-notes.md': '| run | faithfulness | relevancy | precision |\n|---|---|---|---|\n| 118 | 0.91 | 0.88 | 0.84 |\n| 117 | 0.89 | 0.86 | 0.81 |\n',
        '.kiro/policy.json': '{\n  "allow": ["kb:read", "net:arxiv"],\n  "deny": ["fs:delete"],\n  "approval": ["kb:ingest"]\n}\n'
      },
      agents: [
        { name: 'retriever', role: 'hybrid search', status: 'running', task: 'Indexing t2-ragbench shard 4' },
        { name: 'grader', role: 'RAGAS scoring', status: 'idle', task: 'Awaiting run 119' }
      ],
      skills: ['hybrid-retrieval', 'ragas-eval', 'citation-guard', 'chunk-tune']
    },
    {
      id: 'ops', name: 'Ops Sentinel', tag: 'reliability', accent: '#77e0a6',
      blurb: 'Keeps the gateway, cron jobs and connected nodes honest.',
      model: 'glm-5',
      prompt: 'You are Ops Sentinel. You watch the gateway log, the cron scheduler and every connected node. You report state as measured, not assumed, and you escalate a failing job with its exit reason.',
      workspace: {
        'SOUL.md': '# SOUL — Ops Sentinel\n\nCalm is a monitoring property.\n\n- Measure, then speak.\n- A silent job is not a passing job.\n- Every incident leaves a note.\n',
        'MEMORY.md': '# MEMORY — Ops Sentinel\n\n## Standing\n- gateway uptime target 99.9%\n- daily cost ceiling $12.00\n- cron windows in Asia/Kolkata\n',
        'AGENTS.md': '# AGENTS\n\n| agent | role | model |\n|---|---|---|\n| sentinel | watch | glm-5 |\n| patcher | remediation | webgpu-local-1.5b |\n',
        'incidents/2026-12-02.md': '## gateway restart\n- 04:12 IST stream dropped, 1 node\n- cause: worker evicted, memory pressure\n- fix: cap context at 8k, restart clean\n',
        '.kiro/policy.json': '{\n  "allow": ["gw:read", "cron:run", "node:ping"],\n  "deny": ["fs:delete"],\n  "approval": ["node:disconnect"]\n}\n'
      },
      agents: [
        { name: 'sentinel', role: 'watch', status: 'running', task: 'Tailing gateway log' },
        { name: 'patcher', role: 'remediation', status: 'paused', task: 'Held: approval pending' }
      ],
      skills: ['log-triage', 'cron-audit', 'cost-guard', 'node-health']
    },
    {
      id: 'writer', name: 'Ghost Writer', tag: 'content', accent: '#ffcf6b',
      blurb: 'Turns the run history into prose that survives review.',
      model: 'qwen2.5',
      prompt: 'You are Ghost Writer. You write from the run history and never invent a number. You keep the voice plain, the sentences short, and you cut any line that does not carry information.',
      workspace: {
        'SOUL.md': '# SOUL — Ghost Writer\n\nPlain words, real numbers.\n\n- If I cannot source it, I cut it.\n- One idea per sentence.\n',
        'MEMORY.md': '# MEMORY — Ghost Writer\n\n## Voice\n- short sentences, no filler\n- no emoji in shipped copy\n',
        'AGENTS.md': '# AGENTS\n\n| agent | role | model |\n|---|---|---|\n| drafter | first pass | webgpu-local-1.5b |\n| editor | cut pass | glm-5 |\n',
        'drafts/launch.md': '# Launch note\n\nKIRO OS boots a Node runtime inside the tab. No server, no install.\n',
        '.kiro/policy.json': '{\n  "allow": ["fs:read", "fs:write"],\n  "deny": [],\n  "approval": ["publish"]\n}\n'
      },
      agents: [{ name: 'drafter', role: 'first pass', status: 'idle', task: 'Nothing queued' }],
      skills: ['house-style', 'source-check', 'cut-pass']
    }
  ];

  /* ---------------- models ---------------- */
  var MODELS = [
    {
      id: 'webgpu-local-1.5b', name: 'WebGPU Local (1.5B)', short: 'WebGPU 1.5B',
      vendor: 'local', params: '1.5B', quant: 'q4', size: '~900 MB',
      repo: 'onnx-community/Qwen2.5-Coder-1.5B-Instruct',
      needs: 'Chrome 113+ / WebGPU', key: false, costIn: 0, costOut: 0,
      note: 'Qwen2.5-Coder 1.5B, 4-bit. Runs on WebGPU compute shaders. No API key, no network after the first download.'
    },
    { id: 'local-stub', name: 'Local Stub (0 MB)', short: 'Local Stub', vendor: 'local', params: '—', quant: '—', size: '0 MB', needs: 'any browser', key: false, costIn: 0, costOut: 0, note: 'Deterministic offline planner. No weights, no download. Labelled in every reply it produces.' },
    { id: 'glm-5', name: 'GLM-5 (Z.ai)', short: 'GLM-5', vendor: 'cloud', params: '—', quant: '—', size: 'hosted', needs: 'API key', key: true, costIn: 0.6, costOut: 2.2, note: 'Z.ai flagship for long-horizon agent workflows. Needs a key in Settings.' },
    { id: 'qwen2.5', name: 'Qwen2.5 (Alibaba)', short: 'Qwen2.5', vendor: 'cloud', params: '72B', quant: '—', size: 'hosted', needs: 'API key', key: true, costIn: 0.4, costOut: 1.2, note: '128K context, multilingual. Needs a key in Settings.' }
  ];

  /* ---------------- knowledge bases / mcp (from the harness catalogue) ---------------- */
  var KB = [
    ['open_ragbench', 'arXiv, 3k QA pairs', 'knowledge', '3,000+ QA pairs sourced from arXiv papers for evaluating RAG systems.'],
    ['rag-dataset-1200', 'general purpose', 'knowledge', '1,200 question-answer pairs for training and evaluating RAG pipelines.'],
    ['financial-rag-embedding', 'NVIDIA, 7k+ QA', 'knowledge', '7,000+ financial QA pairs from NVIDIA for training RAG embedding models.'],
    ['ragas-wikiqa', 'RAGAS format', 'knowledge', 'Wikipedia-based QA dataset formatted for the RAGAS evaluation framework.'],
    ['rag-hallucination-dataset-1000', 'adversarial', 'knowledge', '1,000 adversarial examples designed to trigger hallucinations in RAG systems.'],
    ['STaRK', 'NeurIPS 2024', 'knowledge', 'Benchmark for semi-structured knowledge graph retrieval.'],
    ['financial-knowledge-base-rag', 'finance', 'knowledge', 'Financial knowledge base optimised for RAG pipelines.'],
    ['Langchain-Chatchat', 'local KB + RAG', 'knowledge', 'Local knowledge based LLM application built on Langchain.'],
    ['t2-ragbench', '23k+ rows', 'knowledge', 'RAG benchmark with diverse documents for measuring retrieval quality.'],
    ['LlamaHub', '300+ data loaders', 'knowledge', 'A library of data loaders for LLMs by the community.']
  ].map(function (r) { return { id: r[0], name: r[0], tag: r[1], kind: r[2], desc: r[3], docs: 1200 + Math.floor(Math.random() * 24000), chunks: 8000 + Math.floor(Math.random() * 90000) }; });

  var MCP = [
    ['brave-search', 'Brave Search', 'web + local search'],
    ['filesystem', 'Filesystem', 'read, write, list directories'],
    ['puppeteer', 'Puppeteer', 'headless chrome automation'],
    ['github', 'GitHub (official)', 'repos, issues, PRs'],
    ['firecrawl', 'Firecrawl', 'site crawl to markdown'],
    ['sequential-thinking', 'Sequential Thinking', 'structured problem solving'],
    ['playwright', 'Playwright', 'browser automation + a11y'],
    ['context7', 'Context7', 'live code docs'],
    ['netdata', 'Netdata', 'observability + RCA'],
    ['fetch', 'Fetch', 'web content to markdown'],
    ['daytona', 'Daytona', 'code execution sandboxes'],
    ['safeline', 'SafeLine', 'self-hosted WAF'],
    ['toolbox-db', 'MCP Toolbox for Databases', 'BigQuery, MySQL, Postgres'],
    ['trigger-dev', 'Trigger.dev', 'durable agent workflows']
  ].map(function (r, i) {
    return { id: r[0], name: r[1], desc: r[2], connected: i < 4, tools: 3 + ((i * 7) % 14), calls: Math.floor(Math.random() * 400) };
  });

  var SKILL_LIB = [
    ['repo-map', 'dev', 'Index the workspace and answer structure questions.'],
    ['test-driven', 'dev', 'Write the failing test first, then the minimal pass.'],
    ['diff-review', 'dev', 'Review a diff for correctness, not style.'],
    ['npm-resolve', 'dev', 'Resolve and pin a dependency graph inside the VFS.'],
    ['vfs-snapshot', 'dev', 'Snapshot and restore the virtual filesystem.'],
    ['hybrid-retrieval', 'research', 'BM25 + vector fusion over the corpus.'],
    ['ragas-eval', 'research', 'Faithfulness, relevancy, context precision.'],
    ['citation-guard', 'research', 'Block a claim that has no retrieved source.'],
    ['chunk-tune', 'research', 'Tune chunk size against the eval set.'],
    ['log-triage', 'ops', 'Cluster gateway errors and rank by blast radius.'],
    ['cron-audit', 'ops', 'Verify every job fired in its window.'],
    ['cost-guard', 'ops', 'Hold the daily spend under budget.'],
    ['node-health', 'ops', 'Latency and reachability per connected node.'],
    ['house-style', 'content', 'House voice rules for shipped copy.'],
    ['source-check', 'content', 'Every number traces to a run or a document.'],
    ['cut-pass', 'content', 'Remove lines that carry no information.'],
    ['using-tmux', 'tooling', 'Interactive CLI sessions through a pty shim.'],
    ['zarr-arrays', 'tooling', 'Chunked N-D arrays for scientific pipelines.'],
    ['video-fetch', 'tooling', 'Pull media for offline review.'],
    ['matlab-agent', 'tooling', 'MATLAB instruction set for the agent.']
  ].map(function (r, i) { return { id: r[0], name: r[0], group: r[1], desc: r[2], runs: (i * 37) % 220 }; });

  /* ---------------- seed factory ---------------- */
  function seedVFS(p) {
    var out = {};
    Object.keys(p.workspace).forEach(function (rel) {
      out['/workspace/' + rel] = { c: p.workspace[rel], enc: 'utf8', mtime: now() - 86400000 };
    });
    return out;
  }

  function seed() {
    var t = now();
    var sessions = [
      { title: 'Refactor module resolver', p: 'kiro-dev', agent: 'kiro-dev', model: 'webgpu-local-1.5b', tin: 41280, tout: 9120, cost: 0.0, status: 'live', msgs: 14 },
      { title: 't2-ragbench eval run 119', p: 'research', agent: 'retriever', model: 'webgpu-local-1.5b', tin: 88210, tout: 20140, cost: 0.0, status: 'live', msgs: 23 },
      { title: 'Gateway restart postmortem', p: 'ops', agent: 'sentinel', model: 'glm-5', tin: 22440, tout: 6120, cost: 1.42, status: 'idle', msgs: 9 },
      { title: 'Launch note — KIRO OS', p: 'writer', agent: 'drafter', model: 'qwen2.5', tin: 9910, tout: 3880, cost: 0.38, status: 'idle', msgs: 6 },
      { title: 'npm graph: esbuild-wasm', p: 'kiro-dev', agent: 'reviewer', model: 'glm-5', tin: 15600, tout: 4400, cost: 0.91, status: 'archived', msgs: 11 },
      { title: 'Cron window audit (IST)', p: 'ops', agent: 'sentinel', model: 'webgpu-local-1.5b', tin: 7300, tout: 2100, cost: 0.0, status: 'idle', msgs: 4 }
    ].map(function (s, i) {
      return {
        id: uid('sess'), title: s.title, personality: s.p, agent: s.agent, model: s.model,
        tokens: { in: s.tin, out: s.tout, limit: 128000 },
        cost: s.cost, status: s.status, messages: s.msgs,
        created: t - (i + 1) * 3600000 * 5, updated: t - i * 900000
      };
    });

    var cost = [];
    for (var i = 13; i >= 0; i--) {
      var d = new Date(t - i * 86400000);
      cost.push({
        d: d.toISOString().slice(0, 10),
        usd: Math.round((2.1 + Math.sin(i * 1.7) * 1.5 + Math.random() * 3.2) * 100) / 100,
        tokens: Math.floor(40000 + Math.random() * 190000)
      });
    }

    var cron = [
      { name: 'gateway.health', expr: '*/5 * * * *', status: 'ok', last: t - 120000, next: t + 180000, dur: 320 },
      { name: 'ragbench.nightly', expr: '0 2 * * *', status: 'ok', last: t - 42000000, next: t + 44000000, dur: 912000 },
      { name: 'cost.rollup', expr: '0 * * * *', status: 'ok', last: t - 2400000, next: t + 1200000, dur: 1400 },
      { name: 'vfs.snapshot', expr: '0 */6 * * *', status: 'warn', last: t - 21000000, next: t + 6000000, dur: 5100 },
      { name: 'evidence.anchor', expr: '0 0 * * *', status: 'ok', last: t - 60000000, next: t + 26400000, dur: 2200 },
      { name: 'node.probe', expr: '*/15 * * * *', status: 'err', last: t - 3000000, next: t + 600000, dur: 0 }
    ].map(function (c) { return Object.assign({ id: uid('cron') }, c); });

    var nodes = [
      { name: 'tab-main', kind: 'browser', status: 'up', ms: 4, region: 'local' },
      { name: 'worker-runtime', kind: 'worker', status: 'up', ms: 9, region: 'local' },
      { name: 'webgpu-0', kind: 'gpu', status: 'idle', ms: 0, region: 'local' },
      { name: 'gateway-ist', kind: 'gateway', status: 'up', ms: 62, region: 'ap-south-1' },
      { name: 'node-ios', kind: 'remote', status: 'degraded', ms: 240, region: 'edge' }
    ].map(function (n) { return Object.assign({ id: uid('node') }, n); });

    var logs = [
      ['info', 'gateway', 'harness allocated, runtime container ready'],
      ['info', 'runtime', 'vfs mounted at /workspace (13 files)'],
      ['info', 'model', 'webgpu-local-1.5b not loaded — weights not downloaded'],
      ['info', 'mcp', '4 servers connected, 62 tools exposed'],
      ['warn', 'cron', 'vfs.snapshot exceeded 5s budget (5.1s)'],
      ['err', 'cron', 'node.probe failed: edge node did not answer in 3000ms'],
      ['info', 'evidence', 'chain head 4f2a91c0, 148 entries'],
      ['info', 'npm', 'registry cache warm: 12 packages']
    ].map(function (l, i) { return { t: t - (8 - i) * 41000, level: l[0], src: l[1], msg: l[2] }; });

    return {
      v: 1,
      activePersonality: 'kiro-dev',
      activeModel: 'webgpu-local-1.5b',
      personalities: PERSONALITIES,
      models: MODELS,
      sessions: sessions,
      agents: [],
      skills: SKILL_LIB.map(function (s) { return Object.assign({ enabled: false }, s); }),
      cron: cron,
      nodes: nodes,
      cost: cost,
      logs: logs,
      kb: KB,
      mcp: MCP,
      evidence: [],
      policy: [],
      vfs: {},
      budget: { daily: 12, spent: 0 },
      booted: t
    };
  }

  /* ---------------- store ---------------- */
  var S = {
    data: null,
    listeners: {},
    on: function (ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); return this; },
    emit: function (ev, payload) {
      (this.listeners[ev] || []).forEach(function (f) { try { f(payload); } catch (e) { console.error(e); } });
      (this.listeners['*'] || []).forEach(function (f) { try { f({ ev: ev, payload: payload }); } catch (e) { } });
    },
    init: function () {
      var raw = null;
      try { raw = localStorage.getItem(KEY); } catch (e) { }
      if (raw) {
        try { this.data = JSON.parse(raw); } catch (e) { this.data = null; }
      }
      if (!this.data || this.data.v !== 1) { this.data = seed(); this.hydrate(); this.persist(); }
      this.ensureVFS();
      return this;
    },
    /* build agents/policy/vfs for the active personality from the seed data */
    hydrate: function () {
      var d = this.data;
      d.personalities.forEach(function (p) {
        Object.keys(p.workspace).forEach(function (rel) {
          d.vfs['/workspace/' + rel] = d.vfs['/workspace/' + rel] || { c: p.workspace[rel], enc: 'utf8', mtime: now() };
        });
      });
      this.applyPersonality(d.activePersonality, true);
      d.evidence = [];
      var h = '00000000';
      for (var i = 0; i < 148; i++) {
        h = hash(h + i + 'seed');
        if (i > 141) d.evidence.push({ id: 'ev_' + h, ts: now() - (148 - i) * 60000, actor: i % 3 ? 'sentinel' : 'kiro-dev', action: ['policy.check', 'cron.run', 'fs.write', 'model.call'][i % 4], hash: h, prev: d.evidence.length ? d.evidence[d.evidence.length - 1].hash : '00000000' });
      }
    },
    ensureVFS: function () {
      var d = this.data;
      d.vfs = d.vfs || {};
      if (!Object.keys(d.vfs).length) this.hydrate();
    },
    persist: function () {
      try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { }
      this.emit('change');
      return true;
    },
    reset: function () {
      try { localStorage.removeItem(KEY); } catch (e) { }
      this.data = seed(); this.hydrate(); this.persist();
      return true;
    },
    personality: function (id) {
      var d = this.data;
      return d.personalities.filter(function (p) { return p.id === (id || d.activePersonality); })[0] || d.personalities[0];
    },
    applyPersonality: function (id, quiet) {
      var d = this.data, p = this.personality(id);
      d.activePersonality = p.id;
      d.agents = p.agents.map(function (a, i) {
        return {
          id: uid('agent'), name: a.name, role: a.role, status: a.status, task: a.task,
          model: i === 0 ? p.model : (i % 2 ? 'glm-5' : 'webgpu-local-1.5b'),
          tokens: { in: 4200 + i * 3100, out: 900 + i * 700 }, personality: p.id
        };
      });
      d.skills.forEach(function (s) { s.enabled = p.skills.indexOf(s.id) !== -1; });
      d.policy = Object.keys(p.workspace['.kiro/policy.json'] ? JSON.parse(p.workspace['.kiro/policy.json']) : { allow: [], deny: [], approval: [] })
        .map(function (k) {
          var pol = JSON.parse(p.workspace['.kiro/policy.json']);
          return { id: uid('pol'), kind: k, rules: pol[k], personality: p.id };
        });
      d.models.forEach(function (m) { m.active = m.id === (p.model || d.activeModel); });
      if (!quiet) { this.persist(); this.emit('personality', p); }
      return p;
    },
    /* -------- vfs -------- */
    vfsList: function (dir) {
      var vfs = this.data.vfs, base = dir.replace(/\/$/, '') || '/';
      var seen = {}, out = [];
      Object.keys(vfs).forEach(function (p) {
        if (p.indexOf(base === '/' ? '/' : base + '/') !== 0) return;
        var rest = p.slice(base === '/' ? 1 : base.length + 1);
        var head = rest.split('/')[0];
        if (!head) return;
        var isDir = rest.indexOf('/') !== -1;
        if (seen[head]) return;
        seen[head] = 1;
        out.push({ name: head, path: (base === '/' ? '' : base) + '/' + head, type: isDir ? 'dir' : 'file', size: isDir ? 0 : (vfs[p].c || '').length, mtime: vfs[p].mtime });
      });
      return out.sort(function (a, b) { return a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1; });
    },
    vfsRead: function (p) {
      var f = this.data.vfs[p];
      if (!f) throw new Error('ENOENT: no such file ' + p);
      return f.c;
    },
    vfsWrite: function (p, c) {
      this.data.vfs[p] = { c: String(c), enc: 'utf8', mtime: now() };
      this.emit('vfs', p); this.persist(); return p;
    },
    vfsDelete: function (p) {
      var n = 0, vfs = this.data.vfs;
      Object.keys(vfs).forEach(function (k) { if (k === p || k.indexOf(p + '/') === 0) { delete vfs[k]; n++; } });
      this.emit('vfs', p); this.persist(); return n;
    },
    vfsSnapshot: function () {
      var snap = JSON.parse(JSON.stringify(this.data.vfs));
      this.data.snapshot = snap; this.persist();
      return { files: Object.keys(snap).length, at: now() };
    },
    vfsRestore: function () {
      if (!this.data.snapshot) throw new Error('no snapshot taken');
      this.data.vfs = JSON.parse(JSON.stringify(this.data.snapshot)); this.persist();
      return { files: Object.keys(this.data.vfs).length };
    },
    /* -------- logs / evidence -------- */
    log: function (level, src, msg) {
      this.data.logs.push({ t: now(), level: level, src: src, msg: msg });
      if (this.data.logs.length > 500) this.data.logs.splice(0, this.data.logs.length - 500);
      this.emit('log', { level: level, src: src, msg: msg });
      return true;
    },
    evidenceAppend: function (actor, action, detail) {
      var ev = this.data.evidence, prev = ev.length ? ev[ev.length - 1].hash : '00000000';
      var h = hash(prev + actor + action + (detail || '') + now());
      var e = { id: 'ev_' + h, ts: now(), actor: actor, action: action, detail: detail || '', hash: h, prev: prev };
      ev.push(e); if (ev.length > 400) ev.shift();
      this.persist(); return e;
    },
    evidenceVerify: function () {
      var ev = this.data.evidence, bad = [];
      for (var i = 1; i < ev.length; i++) if (ev[i].prev !== ev[i - 1].hash) bad.push(ev[i].id);
      return { entries: ev.length, valid: bad.length === 0, broken: bad, head: ev.length ? ev[ev.length - 1].hash : null };
    },
    /* -------- cost -------- */
    costToday: function () {
      var d = this.data, today = new Date().toISOString().slice(0, 10);
      var row = d.cost.filter(function (c) { return c.d === today; })[0];
      return row ? row.usd : 0;
    },
    tokensToday: function () {
      var d = this.data, today = new Date().toISOString().slice(0, 10);
      var row = d.cost.filter(function (c) { return c.d === today; })[0];
      return row ? row.tokens : 0;
    },
    sparkline: function (w, h, key) {
      var rows = this.data.cost.slice(-14), vals = rows.map(function (r) { return r[key || 'usd']; });
      var max = Math.max.apply(null, vals.concat([0.01])), min = Math.min.apply(null, vals);
      var span = Math.max(max - min, 0.01);
      var pts = vals.map(function (v, i) {
        var x = (i / (vals.length - 1)) * (w - 4) + 2;
        var y = h - 3 - ((v - min) / span) * (h - 8);
        return [x, y];
      });
      var dline = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
      var area = dline + ' L' + (w - 2) + ' ' + h + ' L2 ' + h + ' Z';
      return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" style="width:100%;height:' + h + 'px;display:block">' +
        '<defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a878ff" stop-opacity=".38"/><stop offset="1" stop-color="#a878ff" stop-opacity="0"/></linearGradient></defs>' +
        '<path d="' + area + '" fill="url(#sg)"/>' +
        '<path d="' + dline + '" fill="none" stroke="#a878ff" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<circle cx="' + pts[pts.length - 1][0].toFixed(1) + '" cy="' + pts[pts.length - 1][1].toFixed(1) + '" r="2" fill="#5fe0d4"/></svg>';
    },
    /* -------- sessions -------- */
    session: function (id) {
      return this.data.sessions.filter(function (s) { return s.id === id; })[0] || null;
    },
    createSession: function (opts) {
      opts = opts || {};
      var s = {
        id: uid('sess'), title: opts.title || 'untitled session',
        personality: opts.personality || this.data.activePersonality,
        agent: opts.agent || (this.data.agents[0] && this.data.agents[0].name) || 'kiro-dev',
        model: opts.model || this.data.activeModel,
        tokens: { in: 0, out: 0, limit: 128000 }, cost: 0, status: 'live', messages: 0,
        created: now(), updated: now()
      };
      this.data.sessions.unshift(s); this.persist(); return s;
    },
    touchSession: function (id, tin, tout, cost) {
      var s = this.session(id); if (!s) return null;
      s.tokens.in += tin || 0; s.tokens.out += tout || 0; s.cost += cost || 0; s.updated = now();
      this.persist(); return s;
    }
  };

  G.KIRO = { Store: S, uid: uid, now: now, iso: iso, hhmm: hhmm, hash: hash, money: money, nfmt: nfmt };
  S.init();
})(window);
