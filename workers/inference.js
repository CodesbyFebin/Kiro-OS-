/* KIRO OS — WebGPU inference worker
   Loads a 4-bit causal LM (default: Qwen2.5-Coder 1.5B) through
   transformers.js on WebGPU. Nothing here runs until the operator presses
   Download in the model picker; after the first fetch the weights sit in the
   browser cache and no network is needed.
   Messages in:  load | generate | unload | status
   Messages out: status | progress | token | done | error | ready */
'use strict';

var STATE = { state: 'unloaded', model: null, pipe: null, backend: null, pct: 0, bytes: 0, note: '' };
var CDN = [
  'https://esm.sh/@huggingface/transformers',
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers/dist/transformers.min.js'
];
var DEFAULT_MODEL = 'onnx-community/Qwen2.5-Coder-1.5B-Instruct';

function post(m) { self.postMessage(m); }
function setState(s, extra) {
  STATE.state = s;
  post(Object.assign({ type: 'status', state: s, model: STATE.model, backend: STATE.backend, pct: STATE.pct, bytes: STATE.bytes, note: STATE.note }, extra || {}));
}

async function probeWebGPU() {
  if (!self.navigator || !self.navigator.gpu) {
    throw new Error('WebGPU is not available in this browser. Use Chrome 113+ (or Edge), or switch the picker to Local Stub.');
  }
  var adapter = await self.navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('WebGPU adapter request returned null — the GPU is blocklisted or the tab is backgrounded.');
  var info = adapter.info || {};
  return (info.vendor || '') + ' ' + (info.architecture || '') + (info.description ? ' · ' + info.description : '');
}

async function importTransformers() {
  var errors = [];
  for (var i = 0; i < CDN.length; i++) {
    try {
      var mod = await import(CDN[i]);
      if (mod && (mod.pipeline || (mod.default && mod.default.pipeline))) return mod;
      errors.push(CDN[i] + ': module loaded without pipeline()');
    } catch (e) { errors.push(CDN[i] + ': ' + (e && e.message || e)); }
  }
  throw new Error('could not load transformers.js from any CDN — ' + errors.join(' | '));
}

async function load(model) {
  STATE.model = model || DEFAULT_MODEL;
  setState('probing');
  var gpu = await probeWebGPU();
  STATE.backend = 'WebGPU · ' + gpu.trim();
  setState('loading-cdn');
  var T = await importTransformers();
  var pipeline = T.pipeline || (T.default && T.default.pipeline);
  if (T.env && T.env.backends && T.env.backends.onnx) {
    T.env.backends.onnx.wasm.numThreads = 1;
  }
  setState('downloading');
  var lastPct = 0;
  STATE.pipe = await pipeline('text-generation', STATE.model, {
    device: 'webgpu',
    dtype: 'q4',
    progress_callback: function (p) {
      if (!p) return;
      if (p.status === 'progress' && p.total) {
        STATE.pct = Math.round((p.loaded / p.total) * 100);
        STATE.bytes = p.total;
        if (STATE.pct - lastPct >= 2 || STATE.pct === 100) {
          lastPct = STATE.pct;
          post({ type: 'progress', pct: STATE.pct, file: p.file, loaded: p.loaded, total: p.total, state: 'downloading' });
        }
      } else if (p.status === 'done') {
        post({ type: 'progress', pct: STATE.pct, file: p.file, state: 'file-done' });
      } else if (p.status === 'initiate') {
        post({ type: 'progress', pct: STATE.pct, file: p.file, state: 'initiate' });
      }
    }
  });
  STATE.pct = 100;
  setState('ready');
  post({ type: 'ready', model: STATE.model, backend: STATE.backend });
}

async function generate(m) {
  if (!STATE.pipe) throw new Error('model not loaded — press Download in the model picker first');
  var id = m.id;
  var messages = m.messages || [{ role: 'user', content: String(m.prompt || '') }];
  var streamer = null;
  try {
    var T = await importTransformers();
    var TextStreamer = T.TextStreamer || (T.default && T.default.TextStreamer);
    if (TextStreamer) {
      streamer = new TextStreamer(STATE.pipe.tokenizer, {
        skip_prompt: true, skip_special_tokens: true,
        callback_function: function (text) { if (text) post({ type: 'token', id: id, text: text }); }
      });
    }
  } catch (e) { /* no streamer: fall back to a single chunk */ }

  var t0 = performance.now();
  var out = await STATE.pipe(messages, {
    max_new_tokens: m.max_new_tokens || 320,
    do_sample: true, temperature: 0.7, top_p: 0.9,
    repetition_penalty: 1.05,
    streamer: streamer
  });
  var text = '';
  if (Array.isArray(out) && out[0]) {
    var g = out[0].generated_text;
    if (Array.isArray(g)) {
      var last = g[g.length - 1];
      text = (last && (last.content || last.text)) || '';
    } else text = String(g || '');
  }
  post({ type: 'done', id: id, text: text, ms: Math.round(performance.now() - t0) });
}

self.onmessage = async function (e) {
  var m = e.data || {};
  try {
    if (m.type === 'status') { post({ type: 'status', state: STATE.state, model: STATE.model, backend: STATE.backend, pct: STATE.pct, bytes: STATE.bytes, note: STATE.note }); return; }
    if (m.type === 'load') { await load(m.model); return; }
    if (m.type === 'generate') { await generate(m); return; }
    if (m.type === 'unload') {
      STATE.pipe = null; STATE.state = 'unloaded'; STATE.pct = 0;
      post({ type: 'status', state: 'unloaded', model: STATE.model });
      return;
    }
  } catch (err) {
    STATE.note = String(err && err.message || err);
    setState('error', { error: STATE.note });
    post({ type: 'error', id: m.id, message: STATE.note });
  }
};
