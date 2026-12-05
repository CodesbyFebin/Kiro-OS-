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
console.log('v3 hardening source gates: PASS (runtime test remains required)');
