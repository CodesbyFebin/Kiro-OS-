#!/usr/bin/env node
/**
 * scripts/test-golden-path.js — Executable six-step Golden Path E2E test.
 *
 * Boots backend/server.js with mandatory Bearer auth, verifies /health,
 * dispatches reversible + irreversible (Gatekeeper) steps, proves parameter
 * tampering is rejected, approves exact operation, and verifies the resulting
 * SHA-256 receipt chain via scripts/verify-receipt.js.
 */
'use strict';

const assert = require('assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PORT = 17891;
const TOKEN = 'golden-path-token-' + Date.now();
const receiptDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kiro-golden-path-'));
const RECEIPTS_FILE = path.join(receiptDir, 'receipts.jsonl');

function postAction(name, params = {}) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ name, params });
    const req = http.request({
      host: '127.0.0.1',
      port: PORT,
      method: 'POST',
      path: '/actions',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        Authorization: 'Bearer ' + TOKEN,
      },
    }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try { resolve({ status: res.statusCode, json: JSON.parse(data) }); }
        catch (e) { resolve({ status: res.statusCode, raw: data }); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function getJson(reqPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port: PORT,
      method: 'GET',
      path: reqPath,
      headers: { Authorization: 'Bearer ' + TOKEN },
    }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, json: JSON.parse(data) }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function main() {
  const srv = spawn('node', [path.join(ROOT, 'backend/server.js')], {
    cwd: ROOT,
    env: { PATH: process.env.PATH, PORT: String(PORT), KIRO_BRIDGE_TOKEN: TOKEN, KIRO_RECEIPTS_FILE: RECEIPTS_FILE },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((r) => setTimeout(r, 600));

  try {
    // 1. Authenticated health probe
    const h = await getJson('/health');
    assert.strictEqual(h.status, 200);
    assert.strictEqual(h.json.ok, true);
    assert.strictEqual(h.json.services.swarm.agents, 6);
    console.log('✓ Step 1: Authenticated /health verified (6 agents ready)');

    // 2. Reversible step
    const rev = await postAction('swarm.dispatch', { agent: 'architect', capability: 'spec.new', params: { name: 'golden-path' } });
    assert.strictEqual(rev.status, 200);
    assert.strictEqual(rev.json.ok, true);
    console.log('✓ Step 2: Reversible spec.new fixture logged and receipted');

    // 3. Irreversible file.write pauses at Gatekeeper
    const pausePromise = postAction('swarm.dispatch', { agent: 'builder', capability: 'file.write', params: { path: '/src/app.ts', bytes: 120 } });
    await new Promise((r) => setTimeout(r, 150));

    const st = await postAction('swarm.status');
    assert.strictEqual(st.json.result.paused, true);
    const pending = st.json.result.pendingPause;
    assert(pending && pending.invocationId && pending.paramsHash, 'Missing invocationId/paramsHash binding');
    console.log('✓ Step 3: file.write hard-paused at Kiro Gate (invocationId + paramsHash bound)');

    // 4. Tampered parameter hash is denied
    const missing = await postAction('gatekeeper.decide', { choice: 'approve' });
    assert.strictEqual(missing.status, 500);
    const tamper = await postAction('gatekeeper.decide', {
      choice: 'approve', invocationId: pending.invocationId, paramsHash: '0'.repeat(64),
    });
    assert.strictEqual(tamper.status, 500);
    assert(/parameter mismatch/i.test(tamper.json.error));
    console.log('✓ Step 4: Tampered parameter hash rejected by Gatekeeper');

    // 5. Approve exact operation
    const approve = await postAction('gatekeeper.decide', {
      choice: 'approve',
      invocationId: pending.invocationId,
      paramsHash: pending.paramsHash,
    });
    assert.strictEqual(approve.status, 200);
    const pauseRes = await pausePromise;
    assert.strictEqual(pauseRes.json.result.ok, true);
    console.log('✓ Step 5: Exact fixture decision accepted and receipted');

    // 6. Verify receipt chain independently
    const vr = require('child_process').spawnSync('node', [path.join(ROOT, 'scripts/verify-receipt.js')], {
      cwd: ROOT,
      env: { ...process.env, KIRO_RECEIPTS_FILE: RECEIPTS_FILE },
      encoding: 'utf8',
    });
    assert.strictEqual(vr.status, 0, vr.stderr);
    const parsed = JSON.parse(vr.stdout.split('\n\n')[0]);
    assert.strictEqual(parsed.ok, true);
    assert.strictEqual(parsed.count, 2);
    const entries = fs.readFileSync(RECEIPTS_FILE, 'utf8').trim().split('\n').map(JSON.parse);
    entries[1].claim = 'changed after recording';
    fs.writeFileSync(RECEIPTS_FILE, entries.map((entry) => JSON.stringify(entry)).join('\n') + '\n');
    const tampered = require('child_process').spawnSync(
      process.execPath, [path.join(ROOT, 'scripts/verify-receipt.js')],
      { cwd: ROOT, env: { ...process.env, KIRO_RECEIPTS_FILE: RECEIPTS_FILE }, encoding: 'utf8' }
    );
    assert.strictEqual(tampered.status, 1);
    assert.strictEqual(JSON.parse(tampered.stdout.split('\n\n')[0]).ok, false);
    console.log('✓ Step 6: Independent verifier accepted 2 original receipts and rejected the edited chain');
  } finally {
    srv.kill();
    fs.rmSync(receiptDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
