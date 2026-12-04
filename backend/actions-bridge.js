/**
 * backend/actions-bridge.js — page ↔ server action relay.
 *
 * The page calls KIRO_BRIDGE.action(name, params) and gets a Promise. If the
 * unified server is reachable, the call is POSTed to /actions and the response is
 * returned. If not, the call falls back to the in-page JSON-RPC bus and the
 * receipt is still written locally. Either way the page sees one API.
 *
 * The server fans new receipts out over WebSocket; this module subscribes and
 * dispatches them as 'bridge.receipt' events that the SHA-256 Ledger surface
 * listens for.
 */

'use strict';

(function (mod) {
  const RECEIPT = typeof require === 'function' ? require('./receipt.js') : (window.KIRO_RECEIPT);
  const SWARM   = typeof require === 'function' ? require('./swarm.js')   : (window.KIRO_SWARM);

  const BRIDGE_TOKEN = (typeof window !== 'undefined' && window.KIRO_BRIDGE_TOKEN) ||
                       (typeof process !== 'undefined' && process.env && process.env.KIRO_BRIDGE_TOKEN) || null;
  const BRIDGE_URL = (typeof window !== 'undefined' && window.KIRO_BRIDGE_URL) ||
                     'http://127.0.0.1:7778';

  let ws = null;
  const subs = {};

  function connected() { return !!ws && ws.readyState === 1; }

  function connect() {
    if (!BRIDGE_TOKEN) return false;
    if (typeof WebSocket === 'undefined') return false;
    try {
      const wsUrl = BRIDGE_URL.replace(/^http/, 'ws') + '/ws?token=' + encodeURIComponent(BRIDGE_TOKEN);
      ws = new WebSocket(wsUrl);
      ws.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch (e) { return; }
        if (msg.type === 'receipt') {
          (subs['receipt'] || []).forEach((fn) => { try { fn(msg.payload); } catch (e) {} });
        } else if (msg.type === 'gatekeeper.pause') {
          (subs['gatekeeper.pause'] || []).forEach((fn) => { try { fn(msg.payload); } catch (e) {} });
        }
      };
      ws.onclose = () => { ws = null; setTimeout(connect, 3000); };
      return true;
    } catch (e) { return false; }
  }

  function on(event, fn) {
    (subs[event] = subs[event] || []).push(fn);
    // local events too — the swarm emits gatekeeper.pause and receipt locally
    if (typeof window !== 'undefined' && SWARM && SWARM.on) SWARM.on(event, fn);
  }

  /**
   * Call a backend action. Falls back to the local swarm/receipt if the server
   * is unreachable.
   */
  async function action(name, params) {
    if (connected() || (BRIDGE_TOKEN && typeof fetch !== 'undefined')) {
      try {
        const res = await fetch(BRIDGE_URL + '/actions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Kiro-Token': BRIDGE_TOKEN || '',
          },
          body: JSON.stringify({ name, params }),
        });
        if (res.ok) return await res.json();
        if (res.status === 401 || res.status === 403) return { ok: false, error: 'unauthorized' };
      } catch (e) { return { ok: false, error: 'backend unreachable; refusing unguarded local fallback' }; }
    }
    // read-only local fallback when no remote bridge is configured
    if (name === 'gatekeeper.decide' && SWARM) { return SWARM.decide(params); }
    if (name === 'swarm.dispatch' && SWARM) { return SWARM.dispatch(params.agent, params.capability, params.params || {}); }
    if (name === 'receipt.write' && RECEIPT) { return RECEIPT.write(params); }
    if (name === 'receipt.list' && RECEIPT) { return RECEIPT.list(params && params.filter); }
    if (name === 'receipt.verify' && RECEIPT) { return RECEIPT.verify(); }
    if (name === 'swarm.status' && SWARM) { return SWARM.status(); }
    return { ok: false, error: 'unknown action: ' + name };
  }

  mod.connect = connect;
  mod.connected = connected;
  mod.on = on;
  mod.action = action;
})(typeof module !== 'undefined' ? module.exports = (module.exports || {}) : (window.KIRO_BRIDGE = window.KIRO_BRIDGE || {}));
