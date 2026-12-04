#!/usr/bin/env node
/**
 * scripts/test-ws.js — Real WebSocket, Origin, UTF-8 receipt, and Gatekeeper tests.
 */
'use strict';

const assert = require('assert');
const crypto = require('crypto');
const net = require('net');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PORT = 17881;
const TOKEN = 'test-ws-token';

function wsHandshake(opts) {
  return new Promise((resolve, reject) => {
    const sock = net.createConnection({ host: '127.0.0.1', port: PORT }, () => {
      const key = crypto.randomBytes(16).toString('base64');
      const headers = [
        `GET ${opts.path || '/ws?token=' + TOKEN} HTTP/1.1`,
        `Host: 127.0.0.1:${PORT}`,
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Key: ${key}`,
        'Sec-WebSocket-Version: 13',
      ];
      if (opts.origin) headers.push(`Origin: ${opts.origin}`);
      sock.write(headers.join('\r\n') + '\r\n\r\n');
    });
    let buf = Buffer.alloc(0);
    sock.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      const idx = buf.indexOf('\r\n\r\n');
      if (idx === -1) return;
      const head = buf.slice(0, idx).toString('utf8');
      const rest = buf.slice(idx + 4);
      resolve({ sock, head, rest });
    });
    sock.on('error', reject);
  });
}

function readTextFrame(sock, initialBuf) {
  return new Promise((resolve) => {
    let buf = initialBuf || Buffer.alloc(0);
    function tryParse() {
      if (buf.length < 2) return false;
      let len = buf[1] & 0x7f;
      let off = 2;
      if (len === 126) { if (buf.length < 4) return false; len = buf.readUInt16BE(2); off = 4; }
      if (buf.length < off + len) return false;
      resolve(buf.slice(off, off + len).toString('utf8'));
      return true;
    }
    if (tryParse()) return;
    sock.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      tryParse();
    });
  });
}

async function main() {
  // 1. UTF-8 receipt SHA-256 test
  const RECEIPT = require(path.join(ROOT, 'backend/receipt.js'));
  const sample = 'kiro-os-🚀-üñîçødé';
  const expected = crypto.createHash('sha256').update(sample, 'utf8').digest('hex');
  assert.strictEqual(RECEIPT.sha256hex(sample), expected, 'UTF-8 SHA-256 mismatch');
  console.log('✓ UTF-8 SHA-256 verified');

  // 2. Swarm Gatekeeper concurrency & param-drift test
  const SWARM = require(path.join(ROOT, 'backend/swarm.js'));
  const p1 = SWARM.dispatch('crew', 'gatekeeper.decide', { action: 'merge' });
  assert.throws(() => SWARM.dispatch('crew', 'wallet.transfer', { to: 'x', amount: 1 }), /already paused/i);
  const { invocationId, paramsHash } = SWARM.status().pendingPause;
  assert.throws(() => SWARM.decide({ choice: 'approve' }), /invocationId mismatch/i);
  assert.throws(() => SWARM.decide({ choice: 'approve', invocationId, paramsHash: 'tampered' }), /parameter mismatch/i);
  SWARM.decide({ choice: 'approve', invocationId, paramsHash });
  const d1 = await p1;
  assert.strictEqual(d1.ok, true);
  console.log('✓ Swarm Gatekeeper concurrency & parameter binding verified');

  // 3. Live WebSocket server test (no ws.on crash + Origin rejection)
  const srv = spawn('node', [path.join(ROOT, 'backend/server.js')], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', KIRO_BRIDGE_TOKEN: TOKEN, KIRO_RECEIPTS_FILE: path.join(receiptDir, 'server.jsonl') },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((r) => setTimeout(r, 700));

  try {
    // Valid localhost origin
    const okConn = await wsHandshake({ origin: `http://127.0.0.1:${PORT}` });
    assert(okConn.head.startsWith('HTTP/1.1 101'), 'Expected 101 Switching Protocols, got: ' + okConn.head);
    const rawFrame = await readTextFrame(okConn.sock, okConn.rest);
    const msg = JSON.parse(rawFrame);
    assert.strictEqual(msg.type, 'hello');
    okConn.sock.destroy();
    console.log('✓ Live WebSocket handshake + hello frame verified (no ws.on crash)');

    // Hostile cross-origin rejected
    const badConn = await wsHandshake({ origin: 'https://evil.example' });
    assert(badConn.head.startsWith('HTTP/1.1 403'), 'Expected 403 for untrusted origin, got: ' + badConn.head);
    badConn.sock.destroy();
    console.log('✓ Untrusted WebSocket Origin rejected with 403');
  } finally {
    srv.kill();
  }
}

const receiptDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kiro-ws-'));
process.env.KIRO_RECEIPTS_FILE = path.join(receiptDir, 'unit.jsonl');
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
}).finally(() => fs.rmSync(receiptDir, { recursive: true, force: true }));
