/**
 * assets/kirogit.js — KiroGit: an in-browser commit graph with hash-chained
 * evidence. Commits are SHA-256 chained (same primitive as backend/receipt.js),
 * stored in localStorage, and surfaced in sandboxes/kirogit.html.
 *
 * Loaded by the master index.html and by sandboxes/kirogit.html directly. When
 * loaded inside the harness, calls go through KIRO.RPC; when loaded standalone,
 * it uses its own in-page implementation.
 */

'use strict';

(function () {
  const RECEIPT = window.KIRO_RECEIPT || (function () {
    // Standalone fallback: load receipt.js inline by re-implementing its API.
    // We rely on the same canonical() + sha256js as backend/receipt.js.
    // To stay small, we re-evaluate the same code path through a fetch + eval
    // is not allowed by CSP, so we ship a trimmed copy here.
    // (The full module is also loaded by the master index.html; this fallback is
    // only for the rare case where kirogit.html is opened directly without the
    // master shell.)
    return makeStandaloneReceipt();
  })();

  function makeStandaloneReceipt() {
    /* canonical — same as backend/receipt.js */
    function canonical(v) {
      if (v === null || v === undefined) return 'null';
      if (typeof v === 'string') return JSON.stringify(v);
      if (typeof v === 'number' || typeof v === 'boolean') return String(v);
      if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
      const ks = Object.keys(v).sort();
      return '{' + ks.map((k) => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
    }
    /* pure-JS SHA-256 — clean implementation, matches backend/receipt.js */
    const SHA256_K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    const SHA256_H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];
    function rrot(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
    function sha256js(str) {
      const bytes = new Array(str.length);
      for (let i = 0; i < str.length; i++) {
        const c = str.charCodeAt(i);
        bytes[i] = c & 0xff;
        if (c > 0xff) return '';
      }
      const bitLen = bytes.length * 8;
      bytes.push(0x80);
      while (bytes.length % 64 !== 56) bytes.push(0);
      // NOTE: JS bit shifts take the shift amount mod 32, so `bitLen >>> 32`
      // returns bitLen itself rather than 0. Use Math.floor division instead.
      for (let i = 7; i >= 0; i--) {
        bytes.push(Math.floor(bitLen / Math.pow(2, i * 8)) & 0xff);
      }
      const hash = SHA256_H.slice();
      const blockCount = bytes.length / 64;
      for (let blk = 0; blk < blockCount; blk++) {
        const off = blk * 64;
        const w = new Array(64);
        for (let i = 0; i < 16; i++) {
          w[i] = ((bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) |
                  (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3]) >>> 0;
        }
        for (let i = 16; i < 64; i++) {
          const s0 = (rrot(w[i - 15], 7) ^ rrot(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
          const s1 = (rrot(w[i - 2], 17) ^ rrot(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }
        let a = hash[0], b = hash[1], c = hash[2], d = hash[3];
        let e = hash[4], f = hash[5], g = hash[6], h = hash[7];
        for (let i = 0; i < 64; i++) {
          const S1 = (rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25)) >>> 0;
          const ch = ((e & f) ^ (~e & g)) >>> 0;
          const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
          const S0 = (rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22)) >>> 0;
          const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
          const t2 = (S0 + maj) >>> 0;
          h = g; g = f; f = e;
          e = (d + t1) >>> 0;
          d = c; c = b; b = a;
          a = (t1 + t2) >>> 0;
        }
        hash[0] = (hash[0] + a) >>> 0;
        hash[1] = (hash[1] + b) >>> 0;
        hash[2] = (hash[2] + c) >>> 0;
        hash[3] = (hash[3] + d) >>> 0;
        hash[4] = (hash[4] + e) >>> 0;
        hash[5] = (hash[5] + f) >>> 0;
        hash[6] = (hash[6] + g) >>> 0;
        hash[7] = (hash[7] + h) >>> 0;
      }
      let out = '';
      for (let i = 0; i < 8; i++) out += hash[i].toString(16).padStart(8, '0');
      return out;
    }
    const KEY = 'kiro-os.v2.receipts';
    const GENESIS = '0000000000000000000000000000000000000000000000000000000000000000';
    function load() {
      const raw = localStorage.getItem(KEY) || '';
      return raw ? raw.split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
    }
    function save(chain) {
      localStorage.setItem(KEY, chain.map((l) => JSON.stringify(l)).join('\n') + '\n');
    }
    function write(event) {
      const chain = load();
      const prev = chain.length ? chain[chain.length - 1].hash : GENESIS;
      const seq = chain.length + 1;
      const env = { seq, ts: new Date().toISOString(), agent: event.agent || 'system', capability: event.capability, params: event.params || {}, outcome: event.outcome || 'ok', nonce: event.nonce || ('n_' + seq + '_' + Math.random().toString(36).slice(2, 10)), claim: event.claim || null, prevHash: prev };
      env.hash = sha256js(prev + canonical({ seq: env.seq, ts: env.ts, agent: env.agent, capability: env.capability, params: env.params, outcome: env.outcome, nonce: env.nonce, claim: env.claim }));
      chain.push(env); save(chain);
      return env;
    }
    return { canonical, sha256hex: sha256js, GENESIS, write, list: (f) => f ? load().filter((r) => Object.keys(f).every((k) => r[k] === f[k])) : load(), verify: () => { const c = load(); let p = GENESIS; for (let i = 0; i < c.length; i++) { if (c[i].prevHash !== p) return { ok: false, count: i, brokenAt: c[i].seq }; const r = sha256js(p + canonical({ seq: c[i].seq, ts: c[i].ts, agent: c[i].agent, capability: c[i].capability, params: c[i].params, outcome: c[i].outcome, nonce: c[i].nonce, claim: c[i].claim })); if (r !== c[i].hash) return { ok: false, count: i, brokenAt: c[i].seq }; p = c[i].hash; } return { ok: true, count: c.length, brokenAt: null }; }, exportJSONL: () => load().map((r) => JSON.stringify(r)).join('\n') + '\n' };
  }

  /* ---- KiroGit state ---- */
  const BRANCH_KEY = 'kiro-os.v2.kirogit';
  const HEAD_KEY = 'kiro-os.v2.kirogit.head';
  const GENESIS_COMMIT = '0000000000000000000000000000000000000000000000000000000000000000';

  function loadBranches() {
    try { return JSON.parse(localStorage.getItem(BRANCH_KEY) || '{}'); } catch (e) { return {}; }
  }
  function saveBranches(b) { localStorage.setItem(BRANCH_KEY, JSON.stringify(b)); }
  function getHead() { return localStorage.getItem(HEAD_KEY) || 'main'; }
  function setHead(h) { localStorage.setItem(HEAD_KEY, h); }

  function ensureSeed() {
    const b = loadBranches();
    if (Object.keys(b).length === 0) {
      const seedCommit = makeCommit('main', GENESIS_COMMIT, 'KIRO OS v2.0 initial commit', 'kiro-bot', []);
      b.main = { head: seedCommit.hash, commits: [seedCommit] };
      saveBranches(b);
    }
    return b;
  }

  function makeCommit(branch, parentHash, message, author, files) {
    const ts = new Date().toISOString();
    const blob = { branch, parent: parentHash, message, author, files, ts };
    const hash = RECEIPT.sha256hex(RECEIPT.canonical(blob));
    return { hash, ...blob };
  }

  function commit(message, opts) {
    opts = opts || {};
    const b = ensureSeed();
    const head = opts.branch || getHead();
    if (!b[head]) throw new Error('unknown branch: ' + head);
    const parent = b[head].head;
    const c = makeCommit(head, parent, message, opts.author || 'kiro-dev', opts.files || []);
    b[head].commits.push(c);
    b[head].head = c.hash;
    saveBranches(b);
    // Also write a problem-solved receipt so the SHA-256 Ledger sees it.
    const r = RECEIPT.write({
      agent: opts.author || 'kiro-dev',
      capability: 'kirogit.commit',
      params: { branch: head, message, files: (opts.files || []).map((f) => f.path) },
      outcome: 'solved',
      claim: 'committed: ' + message,
    });
    return { commit: c, receipt: r };
  }

  function branch(name, fromBranch) {
    const b = ensureSeed();
    if (b[name]) throw new Error('branch exists: ' + name);
    const src = b[fromBranch || getHead()];
    b[name] = { head: src.head, commits: src.commits.slice() };
    saveBranches(b);
    return b[name];
  }

  function checkout(name) {
    const b = ensureSeed();
    if (!b[name]) throw new Error('unknown branch: ' + name);
    setHead(name);
    return name;
  }

  function log(branchName) {
    const b = ensureSeed();
    const br = b[branchName || getHead()];
    return br ? br.commits.slice().reverse() : [];
  }

  function graph() {
    const b = ensureSeed();
    return Object.keys(b).map((name) => ({ name, head: b[name].head, commits: b[name].commits.length }));
  }

  function status() {
    return { head: getHead(), branches: graph(), headLog: log().slice(0, 8) };
  }

  /* ---- export ---- */
  window.KIROGIT = {
    ensureSeed, commit, branch, checkout, log, graph, status,
    GENESIS_COMMIT,
  };
})();
