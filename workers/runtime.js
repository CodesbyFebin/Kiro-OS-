/* KIRO OS — browser-native Node.js runtime (worker)
   VirtualFS + 40+ shimmed modules + CommonJS resolver + npm via CDN with a
   local registry fallback + a small POSIX-ish shell.
   Messages in:  init | exec | cmd | npm | snapshot | modules
   Messages out: ready | stdout | result | error | npm:done | snapshot | modules */
'use strict';

/* ============================ VirtualFS ============================ */
function VirtualFS(seed) {
  this.files = Object.create(null);      // path -> {c, enc, mtime}
  this.dirs = Object.create(null);
  this.watchers = [];
  if (seed) {
    var self = this;
    Object.keys(seed).forEach(function (p) { self.writeFileSync(p, seed[p].c, seed[p].enc || 'utf8'); });
  }
}
VirtualFS.prototype._norm = function (p) {
  p = String(p == null ? '' : p).replace(/\\/g, '/');
  if (!p.startsWith('/')) p = '/' + p;
  var parts = [];
  p.split('/').forEach(function (s) {
    if (!s || s === '.') return;
    if (s === '..') { parts.pop(); return; }
    parts.push(s);
  });
  return '/' + parts.join('/');
};
VirtualFS.prototype.mkdirSync = function (p, opt) {
  p = this._norm(p);
  if (this.files[p]) throw err('EEXIST', p);
  this.dirs[p] = true;
  if (opt && opt.recursive) {
    var seg = p.split('/');
    for (var i = 2; i <= seg.length; i++) this.dirs[seg.slice(0, i).join('/') || '/'] = true;
  }
  this.dirs['/'] = true;
  return undefined;
};
VirtualFS.prototype.writeFileSync = function (p, data, enc) {
  p = this._norm(p);
  var parent = p.split('/').slice(0, -1).join('/') || '/';
  this.mkdirSync(parent, { recursive: true });
  if (this.dirs[p] && !this.files[p]) { /* writing over a dir is an error in node */ }
  var content = typeof data === 'string' ? data : bytesToStr(data);
  this.files[p] = { c: content, enc: enc || 'utf8', mtime: Date.now() };
  this._notify('change', p);
  return undefined;
};
VirtualFS.prototype.readFileSync = function (p, enc) {
  p = this._norm(p);
  var f = this.files[p];
  if (!f) throw err('ENOENT', p);
  if (enc === 'utf8' || enc === 'utf-8' || enc === undefined) return f.c;
  return strToBytes(f.c);
};
VirtualFS.prototype.existsSync = function (p) { p = this._norm(p); return !!(this.files[p] || this.dirs[p]); };
VirtualFS.prototype.statSync = function (p) {
  p = this._norm(p);
  if (this.dirs[p]) return { isDirectory: function () { return true; }, isFile: function () { return false; }, size: 0, mtimeMs: 0, mode: 16877 };
  var f = this.files[p];
  if (!f) throw err('ENOENT', p);
  return { isDirectory: function () { return false; }, isFile: function () { return true; }, size: f.c.length, mtimeMs: f.mtime, mode: 33188 };
};
VirtualFS.prototype.readdirSync = function (p) {
  p = this._norm(p);
  var self = this, out = Object.create(null);
  var base = p === '/' ? '/' : p + '/';
  Object.keys(this.files).forEach(function (k) {
    if (k.indexOf(base) !== 0) return;
    var rest = k.slice(base.length), head = rest.split('/')[0];
    if (head) out[head] = 1;
  });
  Object.keys(this.dirs).forEach(function (k) {
    if (k === p || k.indexOf(base) !== 0) return;
    var rest = k.slice(base.length), head = rest.split('/')[0];
    if (head) out[head] = 1;
  });
  var names = Object.keys(out);
  if (!names.length && !this.dirs[p]) throw err('ENOENT', p);
  return names;
};
VirtualFS.prototype.unlinkSync = function (p) {
  p = this._norm(p);
  if (!this.files[p]) throw err('ENOENT', p);
  delete this.files[p]; this._notify('change', p);
};
VirtualFS.prototype.rmSync = function (p, opt) {
  p = this._norm(p);
  var self = this, n = 0;
  Object.keys(this.files).forEach(function (k) { if (k === p || k.indexOf(p + '/') === 0) { delete self.files[k]; n++; } });
  Object.keys(this.dirs).forEach(function (k) { if (k === p || k.indexOf(p + '/') === 0) delete self.dirs[k]; });
  if (!n && !(opt && opt.force)) throw err('ENOENT', p);
  this._notify('change', p);
};
VirtualFS.prototype.renameSync = function (a, b) {
  var c = this.readFileSync(a); this.writeFileSync(b, c); this.unlinkSync(a);
};
VirtualFS.prototype.watch = function (p, cb) { this.watchers.push(cb); return { close: function () { } }; };
VirtualFS.prototype._notify = function (ev, p) { this.watchers.forEach(function (f) { try { f(ev, p); } catch (e) { } }); };
VirtualFS.prototype.toSnapshot = function () {
  var out = {}, self = this;
  Object.keys(this.files).forEach(function (k) { out[k] = { c: self.files[k].c, enc: self.files[k].enc, mtime: self.files[k].mtime }; });
  return out;
};
function err(code, p) { var e = new Error(code + ': ' + p); e.code = code; e.path = p; return e; }
function strToBytes(s) { return new TextEncoder().encode(s); }
function bytesToStr(b) { return new TextDecoder().decode(b); }

/* ============================ SHA-256 (sync) ============================ */
var K256 = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];

function sha256bytes(bytes) {
  var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  var l = bytes.length, withPad = l + 9, blocks = Math.ceil(withPad / 64) * 64;
  var m = new Uint8Array(blocks);
  m.set(bytes);
  m[l] = 0x80;
  var bitLen = l * 8;
  var hi = Math.floor(bitLen / 4294967296), lo = bitLen >>> 0;
  m[blocks - 8] = (hi >>> 24) & 255; m[blocks - 7] = (hi >>> 16) & 255; m[blocks - 6] = (hi >>> 8) & 255; m[blocks - 5] = hi & 255;
  m[blocks - 4] = (lo >>> 24) & 255; m[blocks - 3] = (lo >>> 16) & 255; m[blocks - 2] = (lo >>> 8) & 255; m[blocks - 1] = lo & 255;
  var w = new Int32Array(64);
  for (var off = 0; off < blocks; off += 64) {
    for (var i = 0; i < 16; i++) {
      w[i] = (m[off + i * 4] << 24) | (m[off + i * 4 + 1] << 16) | (m[off + i * 4 + 2] << 8) | m[off + i * 4 + 3];
    }
    for (i = 16; i < 64; i++) {
      var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (i = 0; i < 64; i++) {
      var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      var ch = (e & f) ^ (~e & g);
      var t1 = (h + S1 + ch + K256[i] + w[i]) | 0;
      var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      var maj = (a & b) ^ (a & c) ^ (b & c);
      var t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  var out = new Uint8Array(32);
  for (i = 0; i < 8; i++) {
    out[i * 4] = (H[i] >>> 24) & 255; out[i * 4 + 1] = (H[i] >>> 16) & 255; out[i * 4 + 2] = (H[i] >>> 8) & 255; out[i * 4 + 3] = H[i] & 255;
  }
  return out;
}
function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
function hex(b) { var s = ''; for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16); return s; }

/* ============================ Buffer ============================ */
function KBuffer(arg, enc) {
  var u8;
  if (typeof arg === 'number') u8 = new Uint8Array(arg);
  else if (typeof arg === 'string') u8 = new TextEncoder().encode(arg);
  else if (arg instanceof Uint8Array) u8 = new Uint8Array(arg);
  else if (Array.isArray(arg)) u8 = new Uint8Array(arg);
  else u8 = new Uint8Array(0);
  u8.__isBuffer = true;
  u8.toString = function (e) { return new TextDecoder().decode(u8); };
  u8.toJSON = function () { return { type: 'Buffer', data: Array.from(u8) }; };
  return u8;
}
KBuffer.from = function (a, e) { return KBuffer(a, e); };
KBuffer.alloc = function (n, fill) { var b = new Uint8Array(n); if (fill) b.fill(typeof fill === 'string' ? fill.charCodeAt(0) : fill); b.__isBuffer = true; b.toString = function () { return new TextDecoder().decode(b); }; return b; };
KBuffer.concat = function (list) {
  var len = list.reduce(function (a, b) { return a + b.length; }, 0), out = new Uint8Array(len), o = 0;
  list.forEach(function (b) { out.set(b, o); o += b.length; });
  return KBuffer(out);
};
KBuffer.isBuffer = function (b) { return !!(b && b.__isBuffer); };
KBuffer.byteLength = function (s) { return new TextEncoder().encode(String(s)).length; };

/* ============================ shims ============================ */
var BUILTINS = {};
function shim(name, factory) { BUILTINS[name] = factory; }

shim('path', function () {
  var posix = {
    sep: '/', delimiter: ':',
    join: function () {
      var parts = Array.prototype.slice.call(arguments).filter(Boolean).join('/');
      return posix.normalize(parts);
    },
    normalize: function (p) {
      p = String(p || '');
      var abs = p.charAt(0) === '/', out = [];
      p.split('/').forEach(function (s) {
        if (!s || s === '.') return;
        if (s === '..') { if (out.length && out[out.length - 1] !== '..') out.pop(); else if (!abs) out.push('..'); return; }
        out.push(s);
      });
      var r = out.join('/');
      if (abs) r = '/' + r;
      return r || (abs ? '/' : '.');
    },
    resolve: function () {
      var resolved = '', abs = false;
      for (var i = arguments.length - 1; i >= -1 && !abs; i--) {
        var p = i >= 0 ? arguments[i] : '/';
        if (!p) continue;
        resolved = p + '/' + resolved;
        abs = p.charAt(0) === '/';
      }
      return posix.normalize(resolved);
    },
    dirname: function (p) {
      p = String(p); var i = p.lastIndexOf('/');
      if (i === -1) return '.'; if (i === 0) return '/';
      return p.slice(0, i);
    },
    basename: function (p, ext) {
      p = String(p).replace(/\/+$/, '');
      var b = p.slice(p.lastIndexOf('/') + 1);
      if (ext && b.slice(-ext.length) === ext) b = b.slice(0, -ext.length);
      return b;
    },
    extname: function (p) {
      var b = posix.basename(p), i = b.lastIndexOf('.');
      return i <= 0 ? '' : b.slice(i);
    },
    relative: function (from, to) {
      var f = posix.resolve(from).split('/').filter(Boolean), t = posix.resolve(to).split('/').filter(Boolean), i = 0;
      while (i < f.length && f[i] === t[i]) i++;
      return f.slice(i).map(function () { return '..'; }).concat(t.slice(i)).join('/') || '';
    },
    parse: function (p) {
      var dir = posix.dirname(p), base = posix.basename(p), ext = posix.extname(p);
      return { root: p.charAt(0) === '/' ? '/' : '', dir: dir, base: base, ext: ext, name: base.slice(0, base.length - ext.length) };
    },
    format: function (o) {
      var d = o.dir || o.root || '', b = o.base || (o.name || '') + (o.ext || '');
      return d ? posix.join(d, b) : b;
    },
    isAbsolute: function (p) { return String(p).charAt(0) === '/'; },
    toNamespacedPath: function (p) { return p; }
  };
  posix.posix = posix;
  posix.win32 = posix;
  return posix;
});

shim('os', function () {
  return {
    EOL: '\n', platform: function () { return 'browser'; }, type: function () { return 'KiroOS'; },
    release: function () { return '1.0.0'; }, arch: function () { return 'wasm32'; },
    hostname: function () { return 'kiro-tab'; }, homedir: function () { return '/home/kiro'; },
    tmpdir: function () { return '/tmp'; }, cpus: function () { return [{ model: 'webgpu', speed: 0, times: {} }]; },
    totalmem: function () { return 2 * 1024 * 1024 * 1024; }, freemem: function () { return 1024 * 1024 * 1024; },
    uptime: function () { return Math.round(performance.now() / 1000); }, loadavg: function () { return [0, 0, 0]; },
    networkInterfaces: function () { return {}; }, userInfo: function () { return { username: 'kiro', homedir: '/home/kiro', shell: '/bin/kirosh', uid: 1000, gid: 1000 }; }
  };
});

shim('url', function () {
  var URLc = self.URL, legacy = {
    parse: function (s, parseQuery) {
      try {
        var u = new URLc(s, 'http://kiro.local');
        return { href: u.href, protocol: u.protocol, host: u.host, hostname: u.hostname, port: u.port, pathname: u.pathname, search: u.search, query: parseQuery ? u.search.slice(1) : null, hash: u.hash };
      } catch (e) { return {}; }
    },
    format: function (o) { return (o.protocol || '') + '//' + (o.host || o.hostname || '') + (o.pathname || ''); },
    resolve: function (from, to) { return new URLc(to, from).href; }
  };
  legacy.URL = URLc; legacy.URLSearchParams = self.URLSearchParams; legacy.URL = URLc;
  return legacy;
});

shim('util', function () {
  return {
    format: function (f) {
      var args = Array.prototype.slice.call(arguments, 1), i = 0;
      var s = String(f).replace(/%[sdifjoO%]/g, function (m) {
        if (m === '%%') return '%';
        var v = args[i++];
        if (m === '%d' || m === '%i') return String(parseInt(v, 10));
        if (m === '%f') return String(parseFloat(v));
        if (m === '%j') { try { return JSON.stringify(v); } catch (e) { return '[Circular]'; } }
        if (m === '%s') return String(v);
        return utilInspect(v);
      });
      return s + (i < args.length ? ' ' + args.slice(i).map(function (a) { return typeof a === 'string' ? a : utilInspect(a); }).join(' ') : '');
    },
    inspect: function (o) { return utilInspect(o); },
    promisify: function (fn) {
      return function () {
        var args = Array.prototype.slice.call(arguments), self2 = this;
        return new Promise(function (res, rej) {
          fn.apply(self2, args.concat([function (e, v) { e ? rej(e) : res(v); }]));
        });
      };
    },
    inherits: function (ctor, sup) {
      ctor.super_ = sup;
      ctor.prototype = Object.create(sup.prototype, { constructor: { value: ctor, writable: true, configurable: true } });
    },
    deprecate: function (fn) { return fn; },
    isDeepStrictEqual: function (a, b) { return JSON.stringify(a) === JSON.stringify(b); },
    types: { isDate: function (v) { return v instanceof Date; }, isRegExp: function (v) { return v instanceof RegExp; }, isPromise: function (v) { return v && typeof v.then === 'function'; } },
    TextEncoder: TextEncoder, TextDecoder: TextDecoder
  };
});
function utilInspect(o, depth) {
  depth = depth || 0;
  if (o === null) return 'null';
  if (typeof o === 'string') return depth ? JSON.stringify(o) : "'" + o + "'";
  if (typeof o !== 'object') return String(o);
  if (depth > 2) return '[Object]';
  if (Array.isArray(o)) return '[ ' + o.map(function (x) { return utilInspect(x, depth + 1); }).join(', ') + ' ]';
  var keys = Object.keys(o);
  return '{ ' + keys.map(function (k) { return k + ': ' + utilInspect(o[k], depth + 1); }).join(', ') + ' }';
}

shim('events', function () {
  function EE() { this._e = {}; }
  EE.prototype.on = EE.prototype.addListener = function (n, f) { (this._e[n] = this._e[n] || []).push(f); return this; };
  EE.prototype.once = function (n, f) {
    var self2 = this;
    function w() { self2.off(n, w); f.apply(self2, arguments); }
    return this.on(n, w);
  };
  EE.prototype.off = EE.prototype.removeListener = function (n, f) {
    this._e[n] = (this._e[n] || []).filter(function (x) { return x !== f; }); return this;
  };
  EE.prototype.emit = function (n) {
    var args = Array.prototype.slice.call(arguments, 1), list = this._e[n] || [];
    if (n === 'error' && !list.length) throw (args[0] || new Error('Unhandled error'));
    list.slice().forEach(function (f) { f.apply(this, args); }, this);
    return list.length > 0;
  };
  EE.prototype.listeners = function (n) { return (this._e[n] || []).slice(); };
  EE.prototype.eventNames = function () { return Object.keys(this._e); };
  EE.prototype.setMaxListeners = function () { return this; };
  EE.EventEmitter = EE;
  EE.default = EE;
  return EE;
});

shim('assert', function () {
  function AssertionError(m) { var e = new Error(m); e.name = 'AssertionError'; e.code = 'ERR_ASSERTION'; return e; }
  function ok(v, m) { if (!v) throw AssertionError(m || 'expected truthy value'); }
  function deep(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  var a = ok;
  a.ok = ok;
  a.equal = function (x, y, m) { if (x != y) throw AssertionError(m || x + ' != ' + y); };
  a.strictEqual = function (x, y, m) { if (x !== y) throw AssertionError(m || x + ' !== ' + y); };
  a.notStrictEqual = function (x, y, m) { if (x === y) throw AssertionError(m || 'values are strictly equal'); };
  a.deepEqual = a.deepStrictEqual = function (x, y, m) { if (!deep(x, y)) throw AssertionError(m || 'not deep equal'); };
  a.throws = function (fn, m) { try { fn(); } catch (e) { return e; } throw AssertionError(m || 'did not throw'); };
  a.fail = function (m) { throw AssertionError(m || 'failed'); };
  a.AssertionError = AssertionError;
  a.strict = a;
  return a;
});

shim('querystring', function () {
  return {
    parse: function (s) { var o = {}; String(s || '').replace(/^\?/, '').split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); o[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); }); return o; },
    stringify: function (o) { return Object.keys(o).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(o[k]); }).join('&'); },
    escape: encodeURIComponent, unescape: decodeURIComponent
  };
});

shim('crypto', function () {
  function Hash() { this.chunks = []; }
  Hash.prototype.update = function (d) { this.chunks.push(typeof d === 'string' ? new TextEncoder().encode(d) : d); return this; };
  Hash.prototype.digest = function (enc) {
    var len = this.chunks.reduce(function (a, b) { return a + b.length; }, 0), all = new Uint8Array(len), o = 0;
    this.chunks.forEach(function (c) { all.set(c, o); o += c.length; });
    var h = sha256bytes(all);
    return enc === 'hex' || enc === undefined ? hex(h) : KBuffer(h);
  };
  function Hmac(key) { this.key = typeof key === 'string' ? new TextEncoder().encode(key) : key; this.chunks = []; }
  Hmac.prototype.update = function (d) { this.chunks.push(typeof d === 'string' ? new TextEncoder().encode(d) : d); return this; };
  Hmac.prototype.digest = function (enc) {
    var len = this.chunks.reduce(function (a, b) { return a + b.length; }, 0), msg = new Uint8Array(len), o = 0;
    this.chunks.forEach(function (c) { msg.set(c, o); o += c.length; });
    var k = this.key.length > 64 ? sha256bytes(this.key) : this.key;
    var pad = new Uint8Array(64); pad.set(k);
    var ipad = new Uint8Array(64), opad = new Uint8Array(64);
    for (var i = 0; i < 64; i++) { ipad[i] = pad[i] ^ 0x36; opad[i] = pad[i] ^ 0x5c; }
    var inner = sha256bytes(concat(ipad, msg)), outer = sha256bytes(concat(opad, inner));
    return enc === 'hex' || enc === undefined ? hex(outer) : KBuffer(outer);
  };
  function concat(a, b) { var o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; }
  return {
    createHash: function (alg) { if (alg !== 'sha256') throw new Error('crypto: only sha256 is shimmed (asked for ' + alg + ')'); return new Hash(); },
    createHmac: function (alg, key) { if (alg !== 'sha256') throw new Error('crypto: only sha256 HMAC is shimmed'); return new Hmac(key); },
    randomBytes: function (n) { var b = new Uint8Array(n); self.crypto.getRandomValues(b); return KBuffer(b); },
    randomUUID: function () { return self.crypto.randomUUID ? self.crypto.randomUUID() : hex(sha256bytes(KBuffer(String(Math.random() + Date.now())))).slice(0, 32); },
    getRandomValues: function (b) { return self.crypto.getRandomValues(b); },
    timingSafeEqual: function (a, b) { return a.length === b.length && a.every(function (v, i) { return v === b[i]; }); },
    webcrypto: self.crypto
  };
});

shim('buffer', function () { return { Buffer: KBuffer, constants: { MAX_LENGTH: 4096 }, kMaxLength: 4096 }; });

shim('string_decoder', function () {
  function StringDecoder() { }
  StringDecoder.prototype.write = function (b) { return typeof b === 'string' ? b : new TextDecoder().decode(b); };
  StringDecoder.prototype.end = function (b) { return b ? this.write(b) : ''; };
  return { StringDecoder: StringDecoder };
});

shim('stream', function () {
  function Readable(o) { this._buf = ''; this._ended = false; if (o && o.read) this._read = o.read; }
  Readable.prototype.push = function (c) { if (c === null) { this._ended = true; if (this._onend) this._onend(); return; } this._buf += c; if (this._ondata) this._ondata(c); return true; };
  Readable.prototype.on = function (n, f) { if (n === 'data') this._ondata = f; if (n === 'end') this._onend = f; return this; };
  Readable.prototype.pipe = function (w) { var s = this; this.on('data', function (c) { w.write(c); }); this.on('end', function () { w.end && w.end(); }); return w; };
  function Writable(o) { this._onwrite = o && o.write; this.chunks = []; }
  Writable.prototype.write = function (c) { this.chunks.push(c); if (this._onwrite) this._onwrite(c); return true; };
  Writable.prototype.end = function (c) { if (c) this.write(c); if (this._onfinish) this._onfinish(); };
  Writable.prototype.on = function (n, f) { if (n === 'finish') this._onfinish = f; return this; };
  function Transform(o) { Readable.call(this, o); this._t = (o && o.transform) || function (c, e, cb) { cb(null, c); }; }
  Transform.prototype = Object.create(Readable.prototype);
  Transform.prototype.write = function (c) { var s = this; this._t(c, 'utf8', function (e, out) { s.push(out); }); return true; };
  function PassThrough() { Transform.call(this); }
  PassThrough.prototype = Object.create(Transform.prototype);
  return {
    Readable: Readable, Writable: Writable, Transform: Transform, PassThrough: PassThrough,
    Duplex: Transform, Stream: Readable,
    pipeline: function () { var args = Array.prototype.slice.call(arguments), cb = args.pop(); args[0].pipe(args[1]); if (cb) setTimeout(function () { cb(null); }, 0); },
    finished: function (s, cb) { setTimeout(function () { cb && cb(null); }, 0); }
  };
});

shim('zlib', function () {
  function no(name) { return function () { throw new Error('zlib.' + name + ': the browser exposes gzip only through the async CompressionStream API, which is not shimmed here'); }; }
  return { gzipSync: no('gzipSync'), gunzipSync: no('gunzipSync'), deflateSync: no('deflateSync'), inflateSync: no('inflateSync'), constants: {} };
});

shim('tty', function () {
  function WS() { } WS.prototype.write = function (s) { out(String(s)); return true; }; WS.prototype.isTTY = true; WS.prototype.columns = 100;
  function RS() { } RS.prototype.isTTY = true; RS.prototype.setRawMode = function () { return this; };
  return { WriteStream: WS, ReadStream: RS, isatty: function () { return true; } };
});

shim('perf_hooks', function () {
  return { performance: self.performance, PerformanceObserver: function () { this.observe = function () { }; this.disconnect = function () { }; }, constants: {} };
});

shim('timers', function () {
  return {
    setTimeout: function (f, ms) { return setTimeout(f, ms); }, clearTimeout: function (t) { clearTimeout(t); },
    setInterval: function (f, ms) { return setInterval(f, ms); }, clearInterval: function (t) { clearInterval(t); },
    setImmediate: function (f) { return setTimeout(f, 0); }, clearImmediate: function (t) { clearTimeout(t); }
  };
});

shim('vm', function () {
  return {
    runInNewContext: function (code, ctx) {
      var keys = Object.keys(ctx || {}), vals = keys.map(function (k) { return ctx[k]; });
      return new Function(keys.join(','), code).apply(null, vals);
    },
    createContext: function (c) { return c || {}; },
    isContext: function () { return false; },
    Script: function (code) { this.runInNewContext = function (ctx) { return BUILTINS.vm.runInNewContext(code, ctx); }; }
  };
});

shim('child_process', function () {
  function no(name) { return function () { throw new Error('child_process.' + name + ': no host process in the browser runtime. Use runtime.exec or the shell instead.'); }; }
  return { exec: no('exec'), execSync: no('execSync'), spawn: no('spawn'), spawnSync: no('spawnSync'), fork: no('fork') };
});

['net', 'tls', 'dns', 'dgram', 'http2', 'cluster', 'worker_threads', 'inspector', 'v8', 'async_hooks', 'trace_events', 'diagnostics_channel', 'repl'].forEach(function (m) {
  shim(m, function () { return { __stub: m, note: 'stubbed: no sockets or threads in the browser runtime' }; });
});
shim('http', function () {
  function Server() { this.listen = function () { throw new Error('http: no listening sockets in the browser runtime; use the service-worker bridge'); }; this.close = function () { }; this.on = function () { return this; }; }
  return { createServer: function (h) { return new Server(h); }, request: function () { throw new Error('http.request: not shimmed, use fetch()'); }, get: function () { throw new Error('http.get: not shimmed, use fetch()'); }, STATUS_CODES: { 200: 'OK', 404: 'Not Found', 500: 'Internal Server Error' } };
});
shim('https', function () { return BUILTINS.http(); });
shim('module', function () {
  return {
    createRequire: function () { return require; }, builtinModules: Object.keys(BUILTINS),
    Module: function () { }, isBuiltin: function (n) { return !!BUILTINS[String(n).replace('node:', '')]; }
  };
});
shim('readline', function () {
  return { createInterface: function () { return { on: function () { return this; }, question: function (q, cb) { cb(''); }, close: function () { } }; } };
});
shim('console', function () { return self.console; });
shim('constants', function () { return { O_RDONLY: 0, O_WRONLY: 1, O_RDWR: 2, F_OK: 0 }; });
shim('punycode', function () { return { toASCII: function (s) { return s; }, toUnicode: function (s) { return s; } }; });
shim('domain', function () { return { create: function () { return { on: function () { }, run: function (f) { f(); }, add: function () { } }; } }; });
shim('sys', function () { return BUILTINS.util(); });

/* fs shim — bound per-instance to the VFS */
function fsShim(vfs) {
  var api = {
    readFileSync: function (p, o) { return vfs.readFileSync(p, typeof o === 'string' ? o : (o && o.encoding)); },
    writeFileSync: function (p, d, o) { return vfs.writeFileSync(p, d, typeof o === 'string' ? o : (o && o.encoding)); },
    appendFileSync: function (p, d) { var cur = vfs.existsSync(p) ? vfs.readFileSync(p) : ''; return vfs.writeFileSync(p, cur + d); },
    existsSync: function (p) { return vfs.existsSync(p); },
    mkdirSync: function (p, o) { return vfs.mkdirSync(p, o); },
    readdirSync: function (p, o) {
      var names = vfs.readdirSync(p);
      if (o && o.withFileTypes) return names.map(function (n) { var st = vfs.statSync(p + '/' + n); return { name: n, isDirectory: function () { return st.isDirectory(); }, isFile: function () { return st.isFile(); } }; });
      return names;
    },
    statSync: function (p) { return vfs.statSync(p); },
    lstatSync: function (p) { return vfs.statSync(p); },
    unlinkSync: function (p) { return vfs.unlinkSync(p); },
    rmSync: function (p, o) { return vfs.rmSync(p, o); },
    rmdirSync: function (p, o) { return vfs.rmSync(p, o); },
    renameSync: function (a, b) { return vfs.renameSync(a, b); },
    copyFileSync: function (a, b) { return vfs.writeFileSync(b, vfs.readFileSync(a)); },
    watch: function (p, cb) { return vfs.watch(p, cb); },
    realpathSync: function (p) { return p; },
    constants: { F_OK: 0, R_OK: 4, W_OK: 2, X_OK: 1 }
  };
  var prom = {};
  Object.keys(api).forEach(function (k) {
    if (k.slice(-4) !== 'Sync') return;
    var base = k.slice(0, -4);
    prom[base] = function () {
      var args = arguments;
      return new Promise(function (res, rej) { try { res(api[k].apply(null, args)); } catch (e) { rej(e); } });
    };
  });
  api.promises = prom;
  api.default = api;
  return api;
}

/* ============================ runtime ============================ */
function Runtime(vfs) {
  this.vfs = vfs;
  this.cache = Object.create(null);
  this.pkgCache = Object.create(null);
  this.process = makeProcess();
  this.fs = fsShim(vfs);
}
Runtime.prototype.builtin = function (name) {
  name = String(name).replace(/^node:/, '');
  if (name === 'fs') return this.fs;
  if (name === 'fs/promises') return this.fs.promises;
  if (name === 'process') return this.process;
  if (name === 'path/posix') return BUILTINS.path();
  if (name === 'stream/promises') return BUILTINS.stream();
  if (name === 'timers/promises') return { setTimeout: function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); } };
  if (name === 'util/types') return BUILTINS.util().types;
  var f = BUILTINS[name];
  return f ? f() : null;
};
Runtime.prototype.resolve = function (spec, fromDir) {
  var self2 = this;
  if (this.builtin(spec)) return { kind: 'builtin', id: String(spec).replace(/^node:/, '') };
  var candidates = [];
  if (spec.charAt(0) === '.' || spec.charAt(0) === '/') {
    var base = spec.charAt(0) === '/' ? spec : joinPath(fromDir, spec);
    candidates = [base, base + '.js', base + '.json', base + '.mjs', base + '/index.js', base + '/index.json'];
    for (var i = 0; i < candidates.length; i++) if (this.vfs.existsSync(candidates[i]) && this.vfs.statSync(candidates[i]).isFile()) return { kind: 'file', id: candidates[i] };
    throw new Error("Cannot find module '" + spec + "' from " + fromDir);
  }
  // package
  var pkgName = spec.charAt(0) === '@' ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
  if (this.pkgCache[pkgName]) return { kind: 'pkg', id: pkgName };
  var dirs = ['/node_modules/' + pkgName];
  for (var d = 0; d < dirs.length; d++) {
    var root = dirs[d];
    var pj = root + '/package.json';
    if (this.vfs.existsSync(pj)) {
      var meta = {};
      try { meta = JSON.parse(this.vfs.readFileSync(pj)); } catch (e) { }
      var main = meta.main || 'index.js';
      var tries = [root + '/' + main, root + '/' + main + '.js', root + '/index.js', root + '/dist/index.js'];
      for (var t = 0; t < tries.length; t++) if (this.vfs.existsSync(tries[t])) return { kind: 'file', id: tries[t] };
    }
  }
  throw new Error("Cannot find module '" + spec + "'. Run: npm install " + pkgName);
};
Runtime.prototype.makeRequire = function (fromDir) {
  var self2 = this;
  return function require(spec) {
    var r = self2.resolve(spec, fromDir);
    if (r.kind === 'builtin') return self2.builtin(r.id);
    if (r.kind === 'pkg') return self2.pkgCache[r.id];
    return self2.loadFile(r.id);
  };
};
Runtime.prototype.loadFile = function (path) {
  if (this.cache[path]) return this.cache[path].exports;
  var src = this.vfs.readFileSync(path, 'utf8');
  if (/\.json$/.test(path)) { var j = JSON.parse(src); this.cache[path] = { exports: j }; return j; }
  if (/\.mjs$/.test(path)) throw new Error(path + ': ESM files are not executable here; install the package to get a CJS build');
  var mod = { exports: {}, id: path, filename: path, loaded: false };
  this.cache[path] = mod;
  var fn = new Function('exports', 'require', 'module', '__filename', '__dirname', 'process', 'console', 'Buffer', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
    src + '\n//# sourceURL=' + path);
  fn.call(mod.exports, mod.exports, this.makeRequire(dirnamePath(path)), mod, path, dirnamePath(path), this.process, self.console, KBuffer, setTimeout, clearTimeout, setInterval, clearInterval);
  mod.loaded = true;
  return mod.exports;
};
Runtime.prototype.execute = function (code, filename) {
  var path = filename || '/workspace/__repl__.js';
  var mod = { exports: {}, id: path, filename: path };
  var fn = new Function('exports', 'require', 'module', '__filename', '__dirname', 'process', 'console', 'Buffer',
    code + '\n//# sourceURL=' + path);
  fn.call(mod.exports, mod.exports, this.makeRequire(dirnamePath(path)), mod, path, dirnamePath(path), this.process, self.console, KBuffer);
  return { exports: mod.exports, module: mod };
};
function joinPath(dir, rel) {
  var parts = (dir + '/' + rel).split('/'), out = [];
  parts.forEach(function (s) { if (!s || s === '.') return; if (s === '..') out.pop(); else out.push(s); });
  return '/' + out.join('/');
}
function dirnamePath(p) { var i = p.lastIndexOf('/'); return i <= 0 ? '/' : p.slice(0, i); }

function makeProcess() {
  var p = {
    env: { NODE_ENV: 'development', KIRO_OS: '1', HOME: '/home/kiro', TZ: 'Asia/Kolkata' },
    argv: ['node', '/workspace/main.js'], platform: 'browser', arch: 'wasm32',
    version: 'v20.0.0-kiro', versions: { node: '20.0.0-kiro', v8: 'n/a' },
    cwd: function () { return '/workspace'; }, chdir: function () { },
    nextTick: function (f) { setTimeout(f, 0); },
    hrtime: function (prev) {
      var ns = performance.now() * 1e6, s = Math.floor(ns / 1e9), n = Math.floor(ns % 1e9);
      if (!prev) return [s, n];
      var ds = s - prev[0], dn = n - prev[1];
      if (dn < 0) { ds--; dn += 1e9; }
      return [ds, dn];
    },
    uptime: function () { return performance.now() / 1000; },
    exit: function (c) { throw new Error('process.exit(' + (c || 0) + ')'); },
    memoryUsage: function () { return { rss: 40e6, heapTotal: 20e6, heapUsed: 12e6 }; },
    on: function () { return p; }, once: function () { return p; }, emit: function () { return false; },
    stdout: { write: function (s) { out(String(s)); return true; }, isTTY: false },
    stderr: { write: function (s) { out(String(s)); return true; }, isTTY: false }
  };
  return p;
}

/* ============================ output plumbing ============================ */
var JOB = null, RUNTIME = null, BASE = '', SEED_REGISTRY = null;
function out(s) { if (JOB) post({ type: 'stdout', id: JOB, chunk: s + '\n' }); }
function post(m) { self.postMessage(m); }

/* ============================ npm ============================ */
var LOCAL_REGISTRY = null;
async function loadLocalRegistry() {
  if (LOCAL_REGISTRY) return LOCAL_REGISTRY;
  if (SEED_REGISTRY) return (LOCAL_REGISTRY = SEED_REGISTRY);
  try {
    var href = BASE || self.location.href;
    var r = await fetch(new URL('assets/registry.json', href).href);
    LOCAL_REGISTRY = r.ok ? await r.json() : { packages: [] };
  } catch (e) { LOCAL_REGISTRY = { packages: [] }; }
  return LOCAL_REGISTRY;
}
async function npmInstall(pkg) {
  var name = pkg.split('@')[0] || pkg, ver = pkg.indexOf('@') > 0 ? pkg.slice(pkg.indexOf('@') + 1) : '';
  var result = { name: name, version: ver || 'latest', source: 'cdn', bytes: 0, note: '' };
  var urls = [
    'https://esm.sh/' + name + (ver ? '@' + ver : '') + '?bundle',
    'https://esm.sh/' + name
  ];
  for (var i = 0; i < urls.length; i++) {
    try {
      var mod = await import(urls[i]);
      RUNTIME.pkgCache[name] = mod && mod.default && Object.keys(mod).length === 1 ? mod.default : mod;
      result.source = i === 0 ? 'esm.sh (bundled)' : 'esm.sh';
      result.version = (mod && mod.version) || result.version;
      var src = await (await fetch(urls[i])).text();
      result.bytes = src.length;
      RUNTIME.vfs.mkdirSync('/node_modules/' + name, { recursive: true });
      RUNTIME.vfs.writeFileSync('/node_modules/' + name + '/package.json', JSON.stringify({ name: name, version: result.version, main: 'index.mjs', type: 'module' }));
      RUNTIME.vfs.writeFileSync('/node_modules/' + name + '/index.mjs', '// fetched from ' + urls[i] + '\n' + src);
      return result;
    } catch (e) {
      result.note = String(e && e.message || e);
    }
  }
  // local registry fallback: pure-CJS sources shipped with the project
  var reg = await loadLocalRegistry();
  var hit = (reg.packages || []).filter(function (p) { return p.name === name; })[0];
  if (!hit) throw new Error('npm install ' + name + ' failed: CDN unreachable (' + result.note + ') and not in the local registry cache');
  RUNTIME.vfs.mkdirSync('/node_modules/' + name, { recursive: true });
  RUNTIME.vfs.writeFileSync('/node_modules/' + name + '/package.json', JSON.stringify({ name: name, version: hit.version, main: 'index.js' }));
  RUNTIME.vfs.writeFileSync('/node_modules/' + name + '/index.js', hit.source);
  delete RUNTIME.cache['/node_modules/' + name + '/index.js'];
  var exp = RUNTIME.loadFile('/node_modules/' + name + '/index.js');
  RUNTIME.pkgCache[name] = exp;
  result.source = 'local registry cache';
  result.version = hit.version;
  result.bytes = hit.source.length;
  result.note = 'CDN unreachable — served from the bundled cache';
  return result;
}

/* ============================ shell ============================ */
function runCommand(line) {
  var argv = tokenize(line);
  if (!argv.length) return;
  var cmd = argv[0];
  var vfs = RUNTIME.vfs;
  switch (cmd) {
    case 'help':
      out('kirosh — commands: ls, cd, pwd, cat, echo, mkdir, touch, rm, node <file>, npm install|ls|run, git status, env, date, whoami, clear, help');
      return;
    case 'pwd': out('/workspace'); return;
    case 'whoami': out('kiro'); return;
    case 'date': out(new Date().toString()); return;
    case 'env': Object.keys(RUNTIME.process.env).forEach(function (k) { out(k + '=' + RUNTIME.process.env[k]); }); return;
    case 'ls': {
      var dir = argv[1] || '/workspace';
      if (dir.charAt(0) !== '/') dir = '/workspace/' + dir;
      var names = vfs.readdirSync(dir);
      out(names.length ? names.map(function (n) { var st = vfs.statSync(dir + '/' + n); return st.isDirectory() ? n + '/' : n; }).join('   ') : '(empty)');
      return;
    }
    case 'cat': out(vfs.readFileSync(argv[1] || '', 'utf8')); return;
    case 'echo': out(argv.slice(1).join(' ').replace(/^["']|["']$/g, '')); return;
    case 'mkdir': vfs.mkdirSync(argv[1] || '/workspace/new', { recursive: true }); out('created ' + argv[1]); return;
    case 'touch': vfs.writeFileSync(argv[1] || '/workspace/file', vfs.existsSync(argv[1]) ? vfs.readFileSync(argv[1]) : ''); out('touched ' + argv[1]); return;
    case 'rm': vfs.rmSync(argv[1], { force: true }); out('removed ' + argv[1]); return;
    case 'cd': out('(vfs is flat — paths are absolute, /workspace is the root)'); return;
    case 'clear': post({ type: 'clear', id: JOB }); return;
    case 'node': {
      var f = argv[1];
      if (!f) { out('usage: node <file>'); return; }
      if (f.charAt(0) !== '/') f = '/workspace/' + f;
      RUNTIME.loadFile(f);
      out('(exit 0)');
      return;
    }
    case 'npm': {
      var sub = argv[1] || 'help';
      if (sub === 'install' || sub === 'i') {
        post({ type: 'npm:start', id: JOB, pkg: argv[2] });
        npmInstall(argv[2]).then(function (r) {
          post({ type: 'npm:done', id: JOB, result: r });
          out('added ' + r.name + '@' + r.version + ' via ' + r.source + ' (' + Math.round(r.bytes / 1024) + ' kB)');
        }, function (e) {
          post({ type: 'npm:fail', id: JOB, error: String(e.message || e) });
          out('npm ERR! ' + (e.message || e));
        });
        return;
      }
      if (sub === 'ls' || sub === 'list') {
        var nm = vfs.existsSync('/node_modules') ? vfs.readdirSync('/node_modules') : [];
        out(nm.length ? nm.join('\n') : '(no packages installed)');
        return;
      }
      if (sub === 'run') {
        var pkgJson = {};
        try { pkgJson = JSON.parse(vfs.readFileSync('/workspace/package.json')); } catch (e) { }
        var script = pkgJson.scripts && pkgJson.scripts[argv[2]];
        if (!script) { out('npm ERR! missing script: ' + argv[2]); return; }
        out('> ' + script);
        runCommand(script.replace(/^node\s+/, 'node '));
        return;
      }
      out('npm: install <pkg> | ls | run <script>');
      return;
    }
    case 'git': out('git: no repository in the vfs (this is a browser container)\n  try: git init — not shimmed'); return;
    default:
      out('kirosh: command not found: ' + cmd + '  (type help)');
  }
}
function tokenize(s) {
  var out2 = [], cur = '', q = null;
  for (var i = 0; i < s.length; i++) {
    var c = s[i];
    if (q) { if (c === q) q = null; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (/\s/.test(c)) { if (cur) { out2.push(cur); cur = ''; } continue; }
    cur += c;
  }
  if (cur) out2.push(cur);
  return out2;
}

/* ============================ message router ============================ */
/* one job at a time: async handlers (npm) must not race the shared JOB id */
var QUEUE = Promise.resolve();
self.onmessage = function (e) {
  var m = e.data || {};
  QUEUE = QUEUE.then(function () { return handle(m); }).catch(function () { });
};
async function handle(m) {
  JOB = m.id || null;
  try {
    if (m.type === 'init') {
      BASE = m.base || '';
      SEED_REGISTRY = m.registry || null;
      RUNTIME = new Runtime(new VirtualFS(m.vfs || {}));
      post({ type: 'ready', shims: Object.keys(BUILTINS).length, modules: Object.keys(BUILTINS) });
      return;
    }
    if (!RUNTIME) RUNTIME = new Runtime(new VirtualFS({}));
    if (m.type === 'exec') {
      var t0 = performance.now();
      var res = RUNTIME.execute(m.code, m.filename);
      post({
        type: 'result', id: JOB, ms: Math.round(performance.now() - t0),
        exports: safe(res.exports), files: Object.keys(RUNTIME.vfs.files).length
      });
      return;
    }
    if (m.type === 'run.file') {
      var r2 = RUNTIME.loadFile(m.path);
      post({ type: 'result', id: JOB, exports: safe(r2) });
      return;
    }
    if (m.type === 'cmd') { runCommand(m.line); post({ type: 'result', id: JOB, ok: true }); return; }
    if (m.type === 'npm') { var r3 = await npmInstall(m.pkg); post({ type: 'result', id: JOB, npm: r3 }); return; }
    if (m.type === 'snapshot') { post({ type: 'snapshot', id: JOB, vfs: RUNTIME.vfs.toSnapshot() }); return; }
    if (m.type === 'modules') { post({ type: 'modules', id: JOB, modules: Object.keys(BUILTINS) }); return; }
    if (m.type === 'eval.fs') { post({ type: 'result', id: JOB, ok: true }); return; }
  } catch (err2) {
    post({ type: 'error', id: JOB, message: String(err2 && err2.message || err2), stack: String(err2 && err2.stack || '') });
  }
}
function safe(v) {
  try { return JSON.parse(JSON.stringify(v)); } catch (e) { return String(v); }
}
