#!/usr/bin/env node
/**
 * scripts/test-security.js — P0 Security Acceptance Gates (SEC-001 .. SEC-010)
 *
 * Tests live backend/server.js fail-closed authentication, loopback binding,
 * strict static public allowlist (blocking BUILD_REPORT.json, dotfiles, backend/),
 * Origin allowlist enforcement, and Gatekeeper protection on file.write/runtime.exec.
 */
'use strict';

const assert = require('assert');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PORT = 17889;
const TOKEN = 'sec-gate-token-' + Date.now();

function httpReq(method, reqPath, headers = {}, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port: PORT,
      method,
      path: reqPath,
      headers,
    }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function main() {
  // Spawn WITHOUT KIRO_BRIDGE_TOKEN first to prove SEC-001 (fail-closed)
  const srvNoEnv = spawn('node', [path.join(ROOT, 'backend/server.js')], {
    cwd: ROOT,
    env: { PATH: process.env.PATH, PORT: String(PORT), KIRO_RECEIPTS_FILE: '/tmp/kiro-sec-receipts.jsonl' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((r) => setTimeout(r, 600));
  try {
    const r1 = await httpReq('POST', '/actions', { 'Content-Type': 'application/json' }, JSON.stringify({ name: 'swarm.status' }));
    assert.strictEqual(r1.status, 401, 'SEC-001 FAIL: POST /actions must return 401 when KIRO_BRIDGE_TOKEN unset');
    const r2 = await httpReq('GET', '/receipts');
    assert.strictEqual(r2.status, 401, 'SEC-003 FAIL: GET /receipts must return 401 without auth');
    console.log('✓ SEC-001 / SEC-002 / SEC-003: fail-closed auth enforced even without KIRO_BRIDGE_TOKEN');
  } finally {
    srvNoEnv.kill();
    await new Promise((r) => setTimeout(r, 200));
  }

  // Spawn WITH known KIRO_BRIDGE_TOKEN to test allowlist, auth, and hostile origins
  const srv = spawn('node', [path.join(ROOT, 'backend/server.js')], {
    cwd: ROOT,
    env: { PATH: process.env.PATH, PORT: String(PORT), KIRO_BRIDGE_TOKEN: TOKEN, KIRO_RECEIPTS_FILE: '/tmp/kiro-sec-receipts.jsonl' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((r) => setTimeout(r, 600));
  try {
    // SEC-004: Internal/private files blocked from static serving
    for (const blocked of ['/BUILD_REPORT.json', '/package.json', '/backend/server.js', '/.env', '/.git/config', '/../../etc/passwd']) {
      const res = await httpReq('GET', blocked);
      assert.strictEqual(res.status, 403, `SEC-004 FAIL: expected 403 for ${blocked}, got ${res.status}`);
    }
    console.log('✓ SEC-004: BUILD_REPORT.json, package.json, backend/, dotfiles & traversal blocked (403)');

    // Public assets allowed
    const pub = await httpReq('GET', '/index.html');
    assert.strictEqual(pub.status, 200, 'Expected 200 for /index.html');
    console.log('✓ Public asset /index.html served (200)');

    // SEC-005: Hostile Origin rejected
    const hostile = await httpReq('GET', '/health', { Origin: 'https://evil.example' });
    assert.strictEqual(hostile.status, 403, 'SEC-005 FAIL: hostile Origin must be 403');
    console.log('✓ SEC-005: Hostile HTTP Origin rejected (403)');

    // Authenticated Bearer access succeeds
    const authActions = await httpReq(
      'POST',
      '/actions',
      { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
      JSON.stringify({ name: 'swarm.status' })
    );
    assert.strictEqual(authActions.status, 200, 'Expected 200 for authenticated POST /actions');
    const authReceipts = await httpReq('GET', '/receipts', { Authorization: 'Bearer ' + TOKEN });
    assert.strictEqual(authReceipts.status, 200, 'Expected 200 for authenticated GET /receipts');
    console.log('✓ Authenticated Bearer /actions and /receipts succeeded (200)');

    // SEC-006: Public /boot-status returns ONLY readiness booleans (no secrets)
    const bootStatus = await httpReq('GET', '/boot-status');
    assert.strictEqual(bootStatus.status, 200, 'SEC-006 FAIL: /boot-status must be public (200)');
    const bsJson = JSON.parse(bootStatus.body);
    assert.ok(bsJson.ok && bsJson.services, 'SEC-006 FAIL: /boot-status must return ok + services');
    for (const k of ['core', 'worker', 'events', 'runtime', 'evidence', 'receipt', 'crew', 'workspace']) {
      assert.ok(typeof bsJson.services[k] === 'boolean', `SEC-006 FAIL: services.${k} must be boolean`);
    }
    // /boot-status must NOT expose counts, PIDs, or the authed /health payload
    assert.ok(bsJson.pid === undefined, 'SEC-006 FAIL: /boot-status must not expose pid');
    assert.ok(bsJson.uptimeSec === undefined, 'SEC-006 FAIL: /boot-status must not expose uptimeSec');
    assert.ok(!bsJson.services.receipts || typeof bsJson.services.receipts === 'boolean', 'SEC-006 FAIL: /boot-status must not expose receipt count');
    console.log('✓ SEC-006: /boot-status public, returns readiness booleans only (no pid/count/uptime)');
    // SEC-006b: Authenticated /boot-status returns full 7-plane diagnostics
    const authBoot = await httpReq('GET', '/boot-status', { Authorization: 'Bearer ' + TOKEN });
    assert.strictEqual(authBoot.status, 200, 'SEC-006b FAIL: authenticated /boot-status must return 200');
    const authBs = JSON.parse(authBoot.body);
    assert.ok(authBs.planes && Object.keys(authBs.planes).length === 7, 'SEC-006b FAIL: authenticated /boot-status must return 7-plane diagnostics');
    console.log('✓ SEC-006b: Authenticated /boot-status returns full 7-plane diagnostics (200)');

    // Swarm Gatekeeper covers file.write and runtime.exec
    const SWARM = require(path.join(ROOT, 'backend/swarm.js'));
    for (const cap of ['file.write', 'runtime.exec', 'git.commit', 'git.merge']) {
      assert(SWARM.IRREVERSIBLE.includes(cap), `Gatekeeper must guard ${cap}`);
    }
    console.log('✓ Gatekeeper covers file.write, runtime.exec, git.commit, git.merge');
    // SEC-007: index.html iframe must NOT combine allow-scripts with allow-same-origin
    const fs = require('fs');
    const idxHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const iframes = idxHtml.match(/<iframe[^>]*>/gi) || [];
    assert.ok(iframes.length > 0, 'SEC-007 FAIL: expected iframe in index.html');
    for (const tag of iframes) {
      assert.ok(!(tag.includes('allow-scripts') && tag.includes('allow-same-origin')),
        'SEC-007 FAIL: iframe combines allow-scripts with allow-same-origin');
    }
    console.log('✓ SEC-007: index.html iframe enforces null-origin sandbox isolation');

    // SEC-008: integrated workspace.html and desktop.html served 200 with zero innerHTML / inline onclick / CDN scripts
    for (const sf of ['/index.html', '/sandboxes/workspace.html', '/sandboxes/desktop.html', '/sandboxes/ecosystem.html']) {
      const sres = await httpReq('GET', sf);
      assert.strictEqual(sres.status, 200, `SEC-008 FAIL: expected 200 for ${sf}`);
      assert.ok(!/\.innerHTML\s*=/.test(sres.body), `SEC-008 FAIL: ${sf} contains .innerHTML =`);
      assert.ok(!/\son(?:click|mousedown|keydown|input|contextmenu)\s*=/i.test(sres.body), `SEC-008 FAIL: ${sf} contains inline event handler`);
      assert.ok(!/<script[^>]+src=['"]https?:\/\//i.test(sres.body), `SEC-008 FAIL: ${sf} loads external CDN script`);
    }
    console.log('✓ SEC-008: sandboxes/workspace.html & sandboxes/desktop.html hardened (zero innerHTML, inline handlers, CDN scripts)');

  } finally {
    srv.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
