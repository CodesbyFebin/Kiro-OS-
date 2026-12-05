#!/usr/bin/env node
'use strict';
// Source gates supplement, never replace, live security tests.
const fs = require('fs');
const assert = require('assert');
const path = require('path');
const root = path.resolve(__dirname,'..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const html = read('index.html');
const server = read('backend/server.js');
const ledger = read('backend/receipt.js');
const pages = read('scripts/build-pages.mjs');
assert(html.includes("e.source !== frame.contentWindow"), 'SEC-012: frame source validation absent');
assert(html.includes("e.origin !== 'null'"), 'SEC-012: null-origin validation absent');
assert(html.includes("'./boot-status'"), 'Relative boot status missing');
assert(server.includes('fs.realpathSync(file)'), 'Symlink confinement absent');
assert(server.includes('AUTH_MAX_FAILURES'), 'Auth failure throttling absent');
assert(server.includes('MAX_WS_CLIENTS'), 'WebSocket client cap absent');
assert(server.includes('MAX_BODY_BYTES'), 'Request byte limit absent');
assert(ledger.includes('fs.renameSync(tmp, file)'), 'Atomic receipt save absent');
assert(ledger.includes("e.code === 'ENOENT'"), 'Malformed ledger should fail closed');
assert(ledger.includes('randomBytes(16)'), 'Secure nonce missing');
assert(pages.includes("const directories = ['assets', 'sandboxes', 'workers']"), 'Explicit Pages allowlist missing');
// Independently verify that invalid stored JSON is never treated as a blank, valid chain.
const os = require('os');
const crypto = require('crypto');
const tmp = path.join(os.tmpdir(), 'kiro-v3-ledger-' + crypto.randomBytes(8).toString('hex') + '.jsonl');
const previous = process.env.KIRO_RECEIPTS_FILE;
try {
  process.env.KIRO_RECEIPTS_FILE = tmp;
  const receipt = require('../backend/receipt.js');
  const first = receipt.write({ agent: 'test', capability: 'demo', params: {}, outcome: 'ok' });
  assert(first.hash && receipt.verify().ok, 'Clean ledger must verify');
  fs.writeFileSync(tmp, '{ definitely-not-json }\\n');
  assert.strictEqual(receipt.verify().ok, false, 'Malformed ledger must fail closed');
  assert.throws(() => receipt.write({ agent: 'test', capability: 'demo' }), /integrity check failed/);
  console.log('v3 receipt corruption and write-denial runtime checks: PASS');
} finally {
  if (previous === undefined) delete process.env.KIRO_RECEIPTS_FILE;
  else process.env.KIRO_RECEIPTS_FILE = previous;
  try { fs.unlinkSync(tmp); } catch (e) {}
}
console.log('v3 hardening source and runtime gates: PASS');
