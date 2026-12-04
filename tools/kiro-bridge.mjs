#!/usr/bin/env node
/* kiro-bridge — local gateway between the KIRO OS browser sandboxes and a real
   Kiro agent. One child process per sandbox (ide | cli | crew), each in its own
   working directory, speaking newline-delimited JSON-RPC (ACP) over stdio.
   Zero dependencies. Binds 127.0.0.1 only; a token is required; Origin is checked.

   usage: KIRO_BRIDGE_TOKEN=secret node tools/kiro-bridge.mjs [--port 7777] [--root ./kiro-work]
   agent: KIRO_ACP_CMD="kiro-cli acp"   (default) — only this command is ever spawned. */
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const PORT = Number(arg('port', process.env.KIRO_BRIDGE_PORT || 7777));
const ROOT = path.resolve(arg('root', process.env.KIRO_BRIDGE_ROOT || './kiro-work'));
const TOKEN = process.env.KIRO_BRIDGE_TOKEN || crypto.randomBytes(12).toString('hex');
const CMD = (process.env.KIRO_ACP_CMD || 'kiro-cli acp').trim().split(/\s+/);
const ORIGINS = (process.env.KIRO_BRIDGE_ORIGINS || 'http://localhost:8000,http://127.0.0.1:8000,http://localhost:7778,http://127.0.0.1:7778').split(',');
const SANDBOXES = ['ide', 'cli', 'crew'];
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function frame(str) {
  const p = Buffer.from(str), n = p.length;
  const h = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255])
    : (() => { const b = Buffer.alloc(10); b[0] = 0x81; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })();
  return Buffer.concat([h, p]);
}
function parser(onText, onClose) {
  let buf = Buffer.alloc(0), msg = [];
  return (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    for (;;) {
      if (buf.length < 2) return;
      const fin = buf[0] & 0x80, op = buf[0] & 15, masked = buf[1] & 0x80;
      let len = buf[1] & 127, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 8 * 1024 * 1024) return onClose();
      if (buf.length < off + (masked ? 4 : 0) + len) return;
      const mask = masked ? buf.subarray(off, off + 4) : null; off += masked ? 4 : 0;
      const data = Buffer.from(buf.subarray(off, off + len));
      if (mask) for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      buf = buf.subarray(off + len);
      if (op === 8) return onClose();
      if (op === 1 || op === 0) { msg.push(data); if (fin) { onText(Buffer.concat(msg).toString()); msg = []; } }
    }
  };
}

const live = new Map(); // sandbox -> { child, sock }
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ bridge: 'kiro-bridge', agent: CMD.join(' '), sandboxes: SANDBOXES, live: [...live.keys()] }));
});

server.on('upgrade', (req, sock) => {
  const u = new URL(req.url, 'http://x'), sb = u.searchParams.get('sandbox');
  const deny = (c, why) => { sock.write(`HTTP/1.1 ${c} ${why}\r\nConnection: close\r\n\r\n`); sock.destroy(); };
  const tok = Buffer.from(u.searchParams.get('token') || ''), want = Buffer.from(TOKEN);
  if (tok.length !== want.length || !crypto.timingSafeEqual(tok, want)) return deny(401, 'bad token');
  if (req.headers.origin !== undefined && !ORIGINS.includes(req.headers.origin)) return deny(403, 'origin');
  if (!SANDBOXES.includes(sb)) return deny(400, 'unknown sandbox');
  if (live.has(sb)) return deny(409, 'sandbox already attached');
  const key = req.headers['sec-websocket-key']; if (!key) return deny(400, 'no key');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' +
    crypto.createHash('sha1').update(key + GUID).digest('base64') + '\r\n\r\n');

  const cwd = path.join(ROOT, sb); fs.mkdirSync(cwd, { recursive: true });
  const send = (o) => { if (!sock.destroyed) sock.write(frame(JSON.stringify(o))); };
  let child;
  const safeEnv = { PATH: process.env.PATH || '', HOME: process.env.HOME || '', LANG: process.env.LANG || 'C.UTF-8', TERM: process.env.TERM || 'xterm-256color' };
  try { child = spawn(CMD[0], CMD.slice(1), { cwd, env: safeEnv, stdio: ['pipe', 'pipe', 'pipe'] }); }
  catch (e) { send({ bridge: 'error', message: String(e.message) }); return sock.destroy(); }
  live.set(sb, { child, sock });
  console.log(`[${sb}] attached, cwd ${cwd}`);
  send({ bridge: 'ready', sandbox: sb, cwd, agent: CMD.join(' ') });

  let out = '';
  child.stdout.on('data', (d) => { out += d; let i; while ((i = out.indexOf('\n')) >= 0) { const l = out.slice(0, i).trim(); out = out.slice(i + 1); if (l) send({ bridge: 'agent', line: l }); } });
  child.stderr.on('data', (d) => send({ bridge: 'stderr', text: String(d).slice(0, 2000) }));
  child.on('error', (e) => { send({ bridge: 'error', message: e.code === 'ENOENT' ? `cannot start "${CMD[0]}": not found on PATH` : e.message }); sock.end(); });
  child.on('exit', (c) => { send({ bridge: 'exit', code: c }); sock.end(); });
  const end = () => { if (live.get(sb)?.sock === sock) live.delete(sb); child.kill(); console.log(`[${sb}] detached`); };
  sock.on('close', end); sock.on('error', end);
  sock.on('data', parser((t) => {
    let m; try { m = JSON.parse(t); } catch { return send({ bridge: 'error', message: 'bad json' }); }
    if (m && typeof m.line === 'string') child.stdin.write(m.line.replace(/\n/g, ' ') + '\n'); // forward one JSON-RPC line to the agent
  }, () => sock.end()));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`kiro-bridge listening on ws://127.0.0.1:${PORT}`);
  console.log('token: [redacted — pass via KIRO_BRIDGE_TOKEN env]');
  console.log(`agent: ${CMD.join(' ')}   workdirs under ${ROOT}`);
});
