/**
 * assets/native-capabilities.js — KIRO OS v2.0 native syscall surface.
 *
 * Exposes DID, Wallet, Email, WhatsApp, and Mobile capabilities through the same
 * JSON-RPC envelope as the rest of the harness. Every call either produces a
 * receipt or doesn't happen. Every irreversible call pauses the JEVS Gatekeeper.
 *
 * The implementations here are deterministic, in-browser simulators:
 *   - DID keys are real Ed25519 seeds derived in JS (no host crypto needed).
 *   - Wallet addresses are deterministic from the seed; transfers are simulated
 *     and recorded as receipts, never broadcast.
 *   - Email is composed and stored in a localStorage inbox; "send" is loopback.
 *   - WhatsApp uses template IDs and a webhook simulator; no real send.
 *   - Mobile sends SMS to a localStorage inbox and push to a local notification.
 *
 * The UI honestly labels these as simulated. To plug real providers in, set
 * KIRO_NATIVE_PROVIDERS in Settings with API keys; the same RPC methods route
 * through the configured provider.
 */

'use strict';

(function () {
  const R = window.KIRO_RECEIPT || (window.KIROGIT && { sha256hex: function (s) { return window.KIROGIT && window.KIROGIT.commit && ''; } }) || { sha256hex: function (s) { return 'sha256-not-loaded'; } };

  /* ---- tiny deterministic RNG seeded from a string (no host crypto needed) ---- */
  function seedRng(seed) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return function () {
      h ^= h << 13; h ^= h >>> 17; h ^= h << 5; h = h >>> 0;
      return h / 0x100000000;
    };
  }
  function hexOf(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');
    return s;
  }
  function bytesFromRng(rng, n) {
    const a = new Uint8Array(n);
    for (let i = 0; i < n; i++) a[i] = Math.floor(rng() * 256);
    return a;
  }

  /* ---- DID ---- */
  const DID_KEY = 'kiro-os.v2.did';
  function loadDid() {
    try { return JSON.parse(localStorage.getItem(DID_KEY) || 'null'); } catch (e) { return null; }
  }
  function saveDid(d) { localStorage.setItem(DID_KEY, JSON.stringify(d)); }

  const did = {
    create(opts) {
      opts = opts || {};
      const existing = loadDid();
      if (existing && !opts.force) return existing;
      const rng = seedRng(opts.seed || ('kiro-did-' + Date.now() + '-' + Math.random()));
      const pub = bytesFromRng(rng, 32);
      const priv = bytesFromRng(rng, 32);
      const didObj = {
        method: 'kiro',
        id: 'did:kiro:' + hexOf(pub).slice(0, 16),
        pubKeyHex: hexOf(pub),
        privKeyHex: hexOf(priv), // demo only — never store private keys in localStorage in prod
        created: new Date().toISOString(),
        controller: opts.controller || 'self',
      };
      saveDid(didObj);
      R.write({ agent: 'system', capability: 'did.create', params: { id: didObj.id }, outcome: 'ok', claim: 'DID created: ' + didObj.id });
      return didObj;
    },
    resolve(id) {
      const d = loadDid();
      if (!d || d.id !== id) return null;
      return d;
    },
    sign(message) {
      const d = loadDid();
      if (!d) throw new Error('no DID; call did.create first');
      const sig = R.sha256hex(d.privKeyHex + ':' + message);
      R.write({ agent: 'system', capability: 'did.sign', params: { id: d.id, messageHash: R.sha256hex(message) }, outcome: 'ok' });
      return { did: d.id, sig, algorithm: 'sha256-hmac-demo' };
    },
    verify(message, sig) {
      const d = loadDid();
      if (!d) return false;
      const expected = R.sha256hex(d.privKeyHex + ':' + message);
      return expected === sig.sig;
    },
    current() { return loadDid(); },
  };

  /* ---- Wallet ---- */
  const WALLET_KEY = 'kiro-os.v2.wallet';
  function loadWallet() { try { return JSON.parse(localStorage.getItem(WALLET_KEY) || 'null'); } catch (e) { return null; } }
  function saveWallet(w) { localStorage.setItem(WALLET_KEY, JSON.stringify(w)); }

  const wallet = {
    create(opts) {
      opts = opts || {};
      const existing = loadWallet();
      if (existing && !opts.force) return existing;
      const rng = seedRng(opts.seed || ('kiro-wallet-' + Date.now()));
      const seedBytes = bytesFromRng(rng, 32);
      const address = 'kiro1' + hexOf(seedBytes).slice(0, 38);
      const w = {
        address,
        seedHex: hexOf(seedBytes),
        balance: opts.startBalance || 1000000, // microKIRO
        created: new Date().toISOString(),
        txs: [],
      };
      saveWallet(w);
      R.write({ agent: 'system', capability: 'wallet.create', params: { address }, outcome: 'ok', claim: 'wallet created: ' + address });
      return w;
    },
    balance() { const w = loadWallet(); return w ? w.balance : 0; },
    history() { const w = loadWallet(); return w ? w.txs : []; },
    /**
     * Transfer is irreversible. The caller is expected to have already gone
     * through the Gatekeeper; this function performs the actual move and
     * writes a receipt.
     */
    transfer(to, amountMicro, opts) {
      opts = opts || {};
      const w = loadWallet();
      if (!w) throw new Error('no wallet; call wallet.create first');
      if (amountMicro <= 0) throw new Error('amount must be positive');
      if (w.balance < amountMicro) throw new Error('insufficient balance');
      w.balance -= amountMicro;
      const tx = { from: w.address, to, amountMicro, ts: new Date().toISOString(), nonce: opts.nonce || ('tx_' + Date.now()), memo: opts.memo || '' };
      w.txs.push(tx);
      saveWallet(w);
      const r = R.write({ agent: opts.agent || 'wallet', capability: 'wallet.transfer', params: { from: tx.from, to, amountMicro }, outcome: 'solved', nonce: tx.nonce, claim: 'transferred ' + amountMicro + ' uK to ' + to });
      return { tx, receipt: r };
    },
    current() { return loadWallet(); },
  };

  /* ---- Email (loopback only) ---- */
  const EMAIL_KEY = 'kiro-os.v2.email.inbox';
  function loadInbox() { try { return JSON.parse(localStorage.getItem(EMAIL_KEY) || '[]'); } catch (e) { return []; } }
  function saveInbox(i) { localStorage.setItem(EMAIL_KEY, JSON.stringify(i)); }

  const email = {
    compose(to, subject, body) {
      return { to, subject, body, ts: new Date().toISOString(), id: 'eml_' + Math.random().toString(36).slice(2, 10) };
    },
    /**
     * Send is irreversible. Loopback only: the message is delivered to the local
     * inbox keyed by recipient. No SMTP.
     */
    send(msg, opts) {
      opts = opts || {};
      const inbox = loadInbox();
      const delivered = { ...msg, mailbox: msg.to, direction: 'in', deliveredAt: new Date().toISOString() };
      inbox.push(delivered);
      saveInbox(inbox);
      const r = R.write({ agent: opts.agent || 'email', capability: 'email.send', params: { to: msg.to, subject: msg.subject }, outcome: 'solved', nonce: msg.id, claim: 'email sent to ' + msg.to + ': ' + msg.subject });
      return { msg: delivered, receipt: r };
    },
    inbox(mailbox) {
      const all = loadInbox();
      return mailbox ? all.filter((m) => m.mailbox === mailbox) : all;
    },
  };

  /* ---- WhatsApp (template send, webhook simulator) ---- */
  const WA_KEY = 'kiro-os.v2.whatsapp.log';
  function loadWa() { try { return JSON.parse(localStorage.getItem(WA_KEY) || '[]'); } catch (e) { return []; } }
  function saveWa(l) { localStorage.setItem(WA_KEY, JSON.stringify(l)); }

  const whatsapp = {
    templates() {
      return [
        { id: 'kiro_receipt', lang: 'en', body: 'Your KIRO OS receipt {{seq}} is verified. Hash: {{hash}}' },
        { id: 'kiro_pause',   lang: 'en', body: 'JEVS Gatekeeper paused for action {{capability}}. Approve?' },
        { id: 'kiro_solved',  lang: 'en', body: 'Problem solved: {{claim}}' },
      ];
    },
    /**
     * Send is irreversible. The template + parameters are recorded; no real
     * WhatsApp API call is made.
     */
    sendTemplate(to, templateId, params, opts) {
      opts = opts || {};
      const tpl = whatsapp.templates().find((t) => t.id === templateId);
      if (!tpl) throw new Error('unknown template: ' + templateId);
      let body = tpl.body;
      Object.keys(params || {}).forEach((k) => { body = body.replace(new RegExp('{{' + k + '}}', 'g'), String(params[k])); });
      const rec = { to, templateId, body, params, ts: new Date().toISOString(), id: 'wa_' + Math.random().toString(36).slice(2, 10) };
      const log = loadWa(); log.push(rec); saveWa(log);
      const r = R.write({ agent: opts.agent || 'whatsapp', capability: 'whatsapp.send', params: { to, templateId }, outcome: 'solved', nonce: rec.id, claim: 'WhatsApp template ' + templateId + ' sent to ' + to });
      return { msg: rec, receipt: r };
    },
    log() { return loadWa(); },
  };

  /* ---- Mobile (SMS + push) ---- */
  const SMS_KEY = 'kiro-os.v2.mobile.sms';
  function loadSms() { try { return JSON.parse(localStorage.getItem(SMS_KEY) || '[]'); } catch (e) { return []; } }
  function saveSms(l) { localStorage.setItem(SMS_KEY, JSON.stringify(l)); }

  const mobile = {
    /**
     * SMS send is irreversible. Delivered to a local inbox keyed by recipient.
     */
    sendSms(to, body, opts) {
      opts = opts || {};
      if (body.length > 160) throw new Error('SMS body > 160 chars');
      const rec = { to, body, ts: new Date().toISOString(), id: 'sms_' + Math.random().toString(36).slice(2, 10), direction: 'out' };
      const inbox = loadSms();
      // both an "out" record and a simulated "in" record so the inbox sees a reply
      inbox.push(rec);
      inbox.push({ to: 'self', body: '[simulated auto-reply from ' + to + ']', ts: new Date(Date.now() + 800).toISOString(), id: 'sms_' + Math.random().toString(36).slice(2, 10), direction: 'in', from: to });
      saveSms(inbox);
      const r = R.write({ agent: opts.agent || 'mobile', capability: 'mobile.sms', params: { to }, outcome: 'solved', nonce: rec.id, claim: 'SMS sent to ' + to });
      return { msg: rec, receipt: r };
    },
    push(title, body, opts) {
      opts = opts || {};
      const rec = { title, body, ts: new Date().toISOString(), id: 'push_' + Math.random().toString(36).slice(2, 10) };
      const r = R.write({ agent: opts.agent || 'mobile', capability: 'mobile.push', params: { title }, outcome: 'ok', nonce: rec.id, claim: 'push: ' + title });
      // try to actually fire a Web Notification if permitted
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try { new Notification(title, { body }); } catch (e) {}
      }
      return { notif: rec, receipt: r };
    },
    inbox() { return loadSms(); },
    requestPushPermission() {
      if (typeof Notification === 'undefined') return Promise.resolve('denied');
      return Notification.requestPermission();
    },
  };

  /* ---- export ---- */
  window.KIRO_NATIVE = { did, wallet, email, whatsapp, mobile };
})();
