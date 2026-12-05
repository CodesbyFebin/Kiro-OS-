/**
 * backend/receipt.js — SHA-256 hash-chained receipts for KIRO OS v2.0.
 *
 * A receipt is one JSONL line:
 *   { seq, ts, agent, capability, params, outcome, nonce, prevHash, hash }
 * where hash = sha256(prevHash + canonical(event)). The chain is append-only and
 * verifiable offline by scripts/verify-receipt.js.
 *
 * This module is dual-mode: it runs in Node (used by backend/server.js and
 * scripts/verify-receipt.js) and in the browser (loaded by assets/kirogit.js and
 * the SHA-256 Ledger sandbox). The crypto shim picks node:crypto or
 * crypto.subtle / the sync SHA-256 from workers/runtime.js.
 */

'use strict';

(function (mod) {
  /* ---- canonical serialization (stable key order, no whitespace) ---- */
  function canonical(value) {
    if (value === null || value === undefined) return 'null';
    if (typeof value === 'string') return JSON.stringify(value);
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
    const keys = Object.keys(value).sort();
    return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  }

  /* ---- sync SHA-256 (works in both Node and browser via Web Crypto shim) ---- */
  let sha256hex;
  if (typeof module !== 'undefined' && module.require) {
    const nodeCrypto = module.require('crypto');
    sha256hex = function (str) {
      return nodeCrypto.createHash('sha256').update(str, 'utf8').digest('hex');
    };
  } else if (typeof crypto !== 'undefined' && crypto.subtle) {
    // async fallback wrapped in a Promise; we expose both sync and async APIs below
    sha256hex = function (str) {
      // browsers don't expose sync SHA-256 from SubtleCrypto; fall back to a tiny
      // pure-JS SHA-256 (inlined below) so receipts stay deterministic and sync.
      return sha256js(str);
    };
  } else {
    sha256hex = function (str) { return sha256js(str); };
  }

  /* ---- pure-JS SHA-256 (clean implementation, no external deps) ---- */
  // SHA-256 round constants K[0..63] (cube roots of first 64 primes, fractional bits).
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
  // Initial hash values H0..H7 (square roots of first 8 primes, fractional bits).
  const SHA256_H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];

  function rrot(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }

  function sha256js(str) {
    // Convert the string to a byte array. Only ASCII/Latin-1 is supported here;
    // receipt payloads are canonical JSON made of ASCII, so this is enough.
    let bytes;
    if (typeof TextEncoder !== 'undefined') {
      bytes = Array.from(new TextEncoder().encode(str));
    } else {
      const utf8 = unescape(encodeURIComponent(str));
      bytes = new Array(utf8.length);
      for (let i = 0; i < utf8.length; i++) bytes[i] = utf8.charCodeAt(i) & 0xff;
    }
    const bitLen = bytes.length * 8;
    // Pad: 0x80, then zeros, then 64-bit big-endian length.
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    // NOTE: JS bit shifts take the shift amount mod 32, so `bitLen >>> 32`
    // returns bitLen itself rather than 0. We use Math.floor division instead
    // to correctly produce all 8 length bytes for any input size.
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
    for (let i = 0; i < 8; i++) {
      out += hash[i].toString(16).padStart(8, '0');
    }
    return out;
  }

  /* ---- chain state ---- */
  const STORAGE_KEY = 'kiro-os.v2.receipts';
  const GENESIS = '0000000000000000000000000000000000000000000000000000000000000000';

  function loadChain() {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY) || '';
      return raw ? raw.split('\n').filter(Boolean).map((line) => JSON.parse(line)) : [];
    }
    if (typeof module !== 'undefined' && module.require) {
      const fs = module.require('fs');
      try {
        const raw = fs.readFileSync(process.env.KIRO_RECEIPTS_FILE || './evidence/receipts.jsonl', 'utf8');
        return raw.split('\n').filter(Boolean).map((line) => JSON.parse(line));
      } catch (e) { if (e && e.code === 'ENOENT') return []; throw e; }
    }
    return [];
  }

  function saveChain(chain) {
    const text = chain.map((line) => JSON.stringify(line)).join('\n') + '\n';
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, text);
    }
    if (typeof module !== 'undefined' && module.require) {
      const fs = module.require('fs');
      const path = module.require('path');
      const file = path.resolve(process.env.KIRO_RECEIPTS_FILE || './evidence/receipts.jsonl');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const tmp = file + '.' + process.pid + '.' + Date.now() + '.tmp';
      try {
        fs.writeFileSync(tmp, text, { mode: 0o600, flag: 'wx' });
        fs.renameSync(tmp, file);
      } catch (e) { try { fs.unlinkSync(tmp); } catch (_) {} throw e; }
    }
  }

  /**
   * Append a receipt for an event. Returns the receipt (with hash).
   *
   * @param {object} event  { agent, capability, params, outcome, nonce, claim? }
   * @returns {object}      the receipt with seq, ts, prevHash, hash
   */
  function randomNonce() {
    if (typeof module !== 'undefined' && module.require)
      return 'n_' + module.require('crypto').randomBytes(16).toString('hex');
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      return 'n_' + Array.from(bytes, (b) => b.toString(16).padStart(2,'0')).join('');
    }
    throw new Error('cryptographic randomness unavailable');
  }
  function write(event) {
    const existing = verify();
    if (!existing.ok) throw new Error('receipt ledger integrity check failed');
    const chain = loadChain();
    const prevHash = chain.length ? chain[chain.length - 1].hash : GENESIS;
    const seq = chain.length + 1;
    const ts = new Date().toISOString();
    const envelope = {
      seq,
      ts,
      agent: event.agent || 'system',
      capability: event.capability,
      params: event.params || {},
      outcome: event.outcome || 'ok',
      nonce: event.nonce || randomNonce(),
      claim: event.claim || null,
      prevHash,
    };
    envelope.hash = sha256hex(prevHash + canonical({
      seq: envelope.seq,
      ts: envelope.ts,
      agent: envelope.agent,
      capability: envelope.capability,
      params: envelope.params,
      outcome: envelope.outcome,
      nonce: envelope.nonce,
      claim: envelope.claim,
    }));
    chain.push(envelope);
    saveChain(chain);
    return envelope;
  }

  /**
   * Verify the entire chain. Returns { ok, count, brokenAt }.
   */
  function verify() {
    let chain;
    try { chain = loadChain(); }
    catch (e) { return { ok: false, count: 0, brokenAt: 0, reason: 'ledger unreadable or malformed' }; }
    let prevHash = GENESIS;
    for (let i = 0; i < chain.length; i++) {
      const r = chain[i];
      if (!r || !Number.isSafeInteger(r.seq) || r.seq !== i + 1)
        return { ok: false, count: i, brokenAt: i + 1, reason: 'sequence mismatch' };
      if (r.prevHash !== prevHash) return { ok: false, count: i, brokenAt: r.seq, reason: 'prevHash mismatch' };
      const recomputed = sha256hex(prevHash + canonical({
        seq: r.seq, ts: r.ts, agent: r.agent, capability: r.capability,
        params: r.params, outcome: r.outcome, nonce: r.nonce, claim: r.claim,
      }));
      if (recomputed !== r.hash) return { ok: false, count: i, brokenAt: r.seq, reason: 'hash mismatch' };
      prevHash = r.hash;
    }
    return { ok: true, count: chain.length, brokenAt: null };
  }

  function list(filter) {
    const chain = loadChain();
    if (!filter) return chain;
    return chain.filter((r) => {
      if (filter.agent && r.agent !== filter.agent) return false;
      if (filter.capability && r.capability !== filter.capability) return false;
      if (filter.outcome && r.outcome !== filter.outcome) return false;
      if (filter.problemSolved && !(r.outcome === 'solved')) return false;
      return true;
    });
  }

  function exportJSONL() {
    return loadChain().map((r) => JSON.stringify(r)).join('\n') + '\n';
  }

  /* ---- export ---- */
  mod.canonical = canonical;
  mod.sha256hex = sha256hex;
  mod.GENESIS = GENESIS;
  mod.write = write;
  mod.verify = verify;
  mod.list = list;
  mod.exportJSONL = exportJSONL;
  mod.loadChain = loadChain;
  mod.saveChain = saveChain;
})(typeof module !== 'undefined' ? module.exports = (module.exports || {}) : (window.KIRO_RECEIPT = window.KIRO_RECEIPT || {}));
