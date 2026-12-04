/**
 * backend/ws-shim.js — minimal RFC 6455 WebSocket server (no external deps).
 *
 * Hardened for KIRO OS v2.0:
 *   - EventEmitter-style .on(event, fn) / .off(event, fn) on WSConn
 *   - Origin allowlist validation on upgrade
 *   - 1 MB max frame payload limit & buffer cleanup
 *   - Ping/pong heartbeat & clean close on protocol errors
 */

'use strict';

const crypto = require('crypto');

const MAX_PAYLOAD_BYTES = 1024 * 1024; // 1 MB

function isAllowedOrigin(origin, hostHeader) {
  if (!origin) return true; // non-browser / same-process CLI clients
  const extra = (process.env.KIRO_ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (extra.includes(origin)) return true;
  try {
    const u = new URL(origin);
    if (u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.hostname === '::1') return true;
    if (hostHeader && u.host === hostHeader) return true;
  } catch (e) {
    return false;
  }
  return false;
}

class WSConn {
  constructor(socket) {
    this.socket = socket;
    this.readyState = 0; // CONNECTING
    this._buf = Buffer.alloc(0);
    this._listeners = {};
    this.onMessage = null;
    this.onClose = null;
    socket.on('data', (chunk) => this._onData(chunk));
    socket.on('end', () => this._close());
    socket.on('error', (err) => {
      this._emit('error', err);
      this._close();
    });
  }
  on(event, fn) {
    (this._listeners[event] = this._listeners[event] || []).push(fn);
    return this;
  }
  off(event, fn) {
    const arr = this._listeners[event];
    if (arr) this._listeners[event] = arr.filter((f) => f !== fn);
    return this;
  }
  _emit(event, arg) {
    (this._listeners[event] || []).slice().forEach((fn) => {
      try { fn(arg); } catch (e) {}
    });
  }
  _handshakeDone() {
    if (this.readyState === 0) {
      this.readyState = 1; // OPEN
      if (this._onOpen) this._onOpen();
      this._emit('open');
    }
  }
  _onData(chunk) {
    if (this._buf.length + chunk.length > MAX_PAYLOAD_BYTES * 2) {
      this.close(1009, 'message too big');
      return;
    }
    this._buf = Buffer.concat([this._buf, chunk]);
    while (this._buf.length >= 2) {
      const b0 = this._buf[0];
      const b1 = this._buf[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) === 0x80;
      let len = b1 & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (this._buf.length < 4) return;
        len = this._buf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (this._buf.length < 10) return;
        const bigLen = this._buf.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_PAYLOAD_BYTES)) { this.close(1009, 'message too big'); return; }
        len = Number(bigLen);
        offset = 10;
      }
      if (len > MAX_PAYLOAD_BYTES) {
        this.close(1009, 'message too big');
        return;
      }
      let mask = null;
      if (masked) {
        if (this._buf.length < offset + 4) return;
        mask = this._buf.slice(offset, offset + 4);
        offset += 4;
      }
      if (this._buf.length < offset + len) return;
      let payload = this._buf.slice(offset, offset + len);
      if (mask) {
        const unmasked = Buffer.allocUnsafe(payload.length);
        for (let i = 0; i < payload.length; i++) unmasked[i] = payload[i] ^ mask[i % 4];
        payload = unmasked;
      }
      this._buf = this._buf.slice(offset + len);
      if (opcode === 0x8) { this._close(); return; }
      if (opcode === 0x9) { this._sendFrame(0xa, payload); continue; } // ping -> pong
      if (opcode === 0x1) {
        const text = payload.toString('utf8');
        if (this.onMessage) this.onMessage(text);
        this._emit('message', text);
      }
    }
  }
  _sendFrame(opcode, payload) {
    if (this.readyState !== 1) return;
    const header = [0x80 | opcode];
    const len = payload.length;
    if (len < 126) header.push(len);
    else if (len < 65536) { header.push(126, (len >> 8) & 0xff, len & 0xff); }
    else {
      header.push(127);
      const b = Buffer.alloc(8);
      b.writeBigUInt64BE(BigInt(len));
      header.push(...b);
    }
    this.socket.write(Buffer.from(header));
    this.socket.write(payload);
  }
  send(text) { this._sendFrame(0x1, Buffer.from(String(text), 'utf8')); }
  close(code, reason) {
    if (this.readyState === 1) {
      const rBuf = reason ? Buffer.from(String(reason), 'utf8').slice(0, 120) : Buffer.alloc(0);
      const payload = Buffer.alloc(2 + rBuf.length);
      payload.writeUInt16BE(code || 1000, 0);
      if (rBuf.length) rBuf.copy(payload, 2);
      this._sendFrame(0x8, payload);
    }
    this._close();
  }
  _close() {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this._buf = Buffer.alloc(0);
    try { this.socket.end(); } catch (e) {}
    if (this.onClose) this.onClose();
    this._emit('close');
  }
}

class WebSocketServer {
  constructor(opts) {
    this.path = opts.path || '/ws';
    this.server = opts.server;
    this._handlers = {};
    this.server.on('upgrade', (req, socket) => {
      const url = (req.url || '').split('?')[0];
      if (url !== this.path) return;
      if (!isAllowedOrigin(req.headers.origin, req.headers.host)) {
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      const key = req.headers['sec-websocket-key'];
      if (!key) { socket.destroy(); return; }
      const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
      const lines = [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        'Sec-WebSocket-Accept: ' + accept,
      ];
      socket.write(lines.join('\r\n') + '\r\n\r\n');
      const conn = new WSConn(socket);
      conn._onOpen = () => { if (this._handlers.connection) this._handlers.connection(conn, req); };
      conn.onMessage = (text) => { if (conn.onmessage) conn.onmessage({ data: text }); };
      conn.onClose = () => { if (conn.onclose) conn.onclose(); };
      process.nextTick(() => conn._handshakeDone());
    });
  }
  on(event, fn) { this._handlers[event] = fn; }
}

module.exports = { WebSocketServer, WSConn, isAllowedOrigin };
