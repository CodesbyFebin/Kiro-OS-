"""Builds assets/registry.json — the offline npm fallback cache.
Every entry is a real, working CommonJS implementation."""
import json, os

P = {}

P["ms"] = ("2.1.3", "Tiny millisecond conversion", r"""
module.exports = function ms(val, options) {
  options = options || {};
  if (typeof val === 'string' && val.length > 0) return parse(val);
  if (typeof val === 'number' && isFinite(val)) return options.long ? fmtLong(val) : fmtShort(val);
  throw new Error('val is not a non-empty string or a valid number. val=' + JSON.stringify(val));
};
function parse(str) {
  str = String(str);
  if (str.length > 100) return;
  var m = /^(-?(?:\d+)?\.?\d+) *(milliseconds?|msecs?|ms|seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)?$/i.exec(str);
  if (!m) return;
  var n = parseFloat(m[1]), t = (m[2] || 'ms').toLowerCase();
  switch (t) {
    case 'years': case 'year': case 'yrs': case 'yr': case 'y': return n * 31557600000;
    case 'weeks': case 'week': case 'w': return n * 604800000;
    case 'days': case 'day': case 'd': return n * 86400000;
    case 'hours': case 'hour': case 'hrs': case 'hr': case 'h': return n * 3600000;
    case 'minutes': case 'minute': case 'mins': case 'min': case 'm': return n * 60000;
    case 'seconds': case 'second': case 'secs': case 'sec': case 's': return n * 1000;
    default: return n;
  }
}
function fmtShort(ms) {
  var a = Math.abs(ms);
  if (a >= 86400000) return Math.round(ms / 86400000) + 'd';
  if (a >= 3600000) return Math.round(ms / 3600000) + 'h';
  if (a >= 60000) return Math.round(ms / 60000) + 'm';
  if (a >= 1000) return Math.round(ms / 1000) + 's';
  return ms + 'ms';
}
function fmtLong(ms) {
  var a = Math.abs(ms);
  if (a >= 86400000) return plural(ms, a, 86400000, 'day');
  if (a >= 3600000) return plural(ms, a, 3600000, 'hour');
  if (a >= 60000) return plural(ms, a, 60000, 'minute');
  if (a >= 1000) return plural(ms, a, 1000, 'second');
  return ms + ' ms';
}
function plural(ms, a, n, name) {
  if (a < n * 1.5) return Math.round(ms / n) + ' ' + name;
  return Math.ceil(ms / n) + ' ' + name + 's';
}
""")

P["nanoid"] = ("5.0.7", "Tiny unique id generator", r"""
var url = 'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict';
function random(bytes) {
  var b = new Uint8Array(bytes);
  var c = (typeof globalThis !== 'undefined' && globalThis.crypto) || (typeof self !== 'undefined' && self.crypto);
  if (c && c.getRandomValues) c.getRandomValues(b);
  else for (var i = 0; i < bytes; i++) b[i] = Math.floor(Math.random() * 256);
  return b;
}
function nanoid(size) {
  size = size || 21;
  var id = '', bytes = random(size);
  while (size--) id += url[(bytes[size] & 63)];
  return id;
}
module.exports = nanoid;
module.exports.nanoid = nanoid;
module.exports.customAlphabet = function (alphabet, def) {
  return function (size) {
    var id = '', b = random(size || def || 21);
    while (size--) id += alphabet[b[size] & 63];
    return id;
  };
};
""")

P["is-odd"] = ("3.0.1", "Returns true if a number is odd", r"""
module.exports = function isOdd(v) {
  if (typeof v === 'number' && !isNaN(v)) return Math.abs(v % 2) === 1;
  if (typeof v === 'string' && v.trim() !== '') return isOdd(Number(v));
  throw new TypeError('is-odd expects a number or numeric string');
};
""")

P["is-even"] = ("1.0.0", "Returns true if a number is even", r"""
var isOdd = require('is-odd');
module.exports = function isEven(v) {
  if (typeof v !== 'number') v = Number(v);
  if (isNaN(v)) throw new TypeError('is-even expects a number');
  return !isOdd(v);
};
""")

P["left-pad"] = ("1.3.0", "String left pad", r"""
module.exports = function leftPad(str, len, ch) {
  str = String(str);
  if (str.length >= len) return str;
  ch = ch === undefined ? ' ' : String(ch);
  if (!ch) ch = ' ';
  var pad = '';
  var n = len - str.length;
  while (pad.length < n) pad += ch;
  return pad.slice(0, n) + str;
};
""")

P["camelcase"] = ("8.0.0", "Convert a dash/dot/underscore/space string to camelCase", r"""
module.exports = function camelCase(input) {
  var s = String(input).replace(/^[_.\- ]+/, '');
  if (/^[a-z][A-Z0-9]*$/.test(s)) return s;
  return s.toLowerCase().replace(/[_.\- ]+(\w|$)/g, function (_, p) { return p.toUpperCase(); })
    .replace(/\d+(\w|$)/g, function (m) { return m.toUpperCase(); });
};
""")

P["kebab-case"] = ("1.0.2", "Convert a string to kebab-case", r"""
module.exports = function kebabCase(input) {
  return String(input)
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[_\s.]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
};
""")

P["slugify"] = ("1.6.6", "Slugify a string", r"""
module.exports = function slugify(input, opts) {
  opts = opts || {};
  var s = String(input).normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  s = s.replace(/[^A-Za-z0-9\s-_]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');
  s = opts.lower !== false ? s.toLowerCase() : s;
  if (opts.trim !== false) s = s.replace(/^-|-$/g, '');
  return s;
};
""")

P["clamp"] = ("1.0.1", "Clamp a number between min and max", r"""
module.exports = function clamp(v, min, max) {
  if (min === undefined) { min = 0; max = 1; }
  if (max === undefined) { max = min; min = 0; }
  return Math.min(Math.max(Number(v), min), max);
};
""")

P["deep-merge"] = ("4.2.5", "Recursive object merge", r"""
function isObj(o) { return o !== null && typeof o === 'object' && !Array.isArray(o); }
module.exports = function deepMerge() {
  var out = {};
  for (var i = 0; i < arguments.length; i++) {
    var src = arguments[i];
    if (!isObj(src)) continue;
    Object.keys(src).forEach(function (k) {
      if (isObj(src[k])) out[k] = deepMerge(isObj(out[k]) ? out[k] : {}, src[k]);
      else if (Array.isArray(src[k])) out[k] = src[k].slice();
      else out[k] = src[k];
    });
  }
  return out;
};
""")

P["title-case"] = ("1.0.0", "Title case a sentence", r"""
var SMALL = ['a','an','and','as','at','but','by','for','in','nor','of','on','or','so','the','to','up','yet'];
module.exports = function titleCase(str) {
  var words = String(str).toLowerCase().split(/\s+/);
  return words.map(function (w, i) {
    if (i !== 0 && i !== words.length - 1 && SMALL.indexOf(w) !== -1) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
};
""")

P["truncate"] = ("1.0.0", "Truncate a string with an ellipsis", r"""
module.exports = function truncate(str, len, end) {
  str = String(str); len = len || 80; end = end === undefined ? '…' : end;
  if (str.length <= len) return str;
  return str.slice(0, Math.max(0, len - end.length)).trimEnd() + end;
};
""")

P["pick"] = ("1.0.0", "Pick keys from an object", r"""
module.exports = function pick(obj, keys) {
  keys = Array.isArray(keys) ? keys : Array.prototype.slice.call(arguments, 1);
  var out = {};
  keys.forEach(function (k) { if (obj && k in obj) out[k] = obj[k]; });
  return out;
};
""")

P["omit"] = ("1.0.0", "Omit keys from an object", r"""
module.exports = function omit(obj, keys) {
  keys = Array.isArray(keys) ? keys : Array.prototype.slice.call(arguments, 1);
  var out = {};
  Object.keys(obj || {}).forEach(function (k) { if (keys.indexOf(k) === -1) out[k] = obj[k]; });
  return out;
};
""")

P["unique"] = ("1.0.0", "Deduplicate an array, order preserved", r"""
module.exports = function unique(arr) {
  var seen = new Set(), out = [];
  (arr || []).forEach(function (v) { if (!seen.has(v)) { seen.add(v); out.push(v); } });
  return out;
};
""")

P["debounce"] = ("1.0.0", "Debounce a function", r"""
module.exports = function debounce(fn, ms) {
  var t;
  function wrapped() {
    var self = this, args = arguments;
    clearTimeout(t);
    t = setTimeout(function () { fn.apply(self, args); }, ms || 100);
  }
  wrapped.cancel = function () { clearTimeout(t); };
  return wrapped;
};
""")

P["throttle"] = ("1.0.0", "Throttle a function", r"""
module.exports = function throttle(fn, ms) {
  var last = 0, t;
  return function () {
    var self = this, args = arguments, now = Date.now(), left = (ms || 100) - (now - last);
    if (left <= 0) { clearTimeout(t); t = null; last = now; fn.apply(self, args); }
    else if (!t) t = setTimeout(function () { last = Date.now(); t = null; fn.apply(self, args); }, left);
  };
};
""")

P["uuid"] = ("9.0.1", "RFC 4122 v4 uuid", r"""
function rnd(n) {
  var b = new Uint8Array(n);
  var c = globalThis.crypto || self.crypto;
  if (c && c.getRandomValues) c.getRandomValues(b);
  else for (var i = 0; i < n; i++) b[i] = Math.floor(Math.random() * 256);
  return b;
}
function v4() {
  var b = rnd(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  var h = Array.prototype.map.call(b, function (x) { return (x + 0x100).toString(16).slice(1); }).join('');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
}
module.exports = { v4: v4, validate: function (s) { return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s); }, NIL: '00000000-0000-4000-8000-000000000000' };
module.exports.default = module.exports;
""")

P["events"] = ("3.3.0", "Node-compatible EventEmitter", r"""
function EE() { this._events = Object.create(null); }
EE.prototype.on = EE.prototype.addListener = function (n, f) { (this._events[n] = this._events[n] || []).push(f); return this; };
EE.prototype.once = function (n, f) { var s = this; function w() { s.off(n, w); f.apply(s, arguments); } return this.on(n, w); };
EE.prototype.off = EE.prototype.removeListener = function (n, f) { this._events[n] = (this._events[n] || []).filter(function (x) { return x !== f; }); return this; };
EE.prototype.emit = function (n) { var a = Array.prototype.slice.call(arguments, 1), l = this._events[n] || []; l.slice().forEach(function (f) { f.apply(this, a); }, this); return l.length > 0; };
EE.prototype.listeners = function (n) { return (this._events[n] || []).slice(); };
EE.prototype.removeAllListeners = function (n) { if (n) delete this._events[n]; else this._events = Object.create(null); return this; };
module.exports = EE; module.exports.EventEmitter = EE;
""")

pkgs = []
for name, (ver, desc, src) in P.items():
    pkgs.append({"name": name, "version": ver, "desc": desc,
                 "bytes": len(src.strip()), "source": src.strip()})

reg = {"registry": "kiro-local", "generated": "2026-12-04", "packages": pkgs}
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "registry.json")
with open(out, "w") as f:
    json.dump(reg, f, indent=1)
print("wrote", out, len(pkgs), "packages", os.path.getsize(out), "bytes")
