# Steering — Technology (v2.0)

The repo is a modular monolith plus a worker island plus an optional Node gateway.
No part of the demo path depends on a remote service.

## Layout

```
kiro-os/
├── index.html                 # master unified shell + top-bar launcher
├── assets/                    # core.js, rpc.js (139 methods), shell.js, boot.js,
│   ├── kirogit.js             #   v2: commit graph + hash chains
│   ├── native-capabilities.js #   v2: DID, Wallet, Email, WhatsApp, Mobile syscalls
│   └── registry.json          # bundled npm cache (19 packages)
├── backend/                   # v2: optional unified server
│   ├── server.js              #   Express + WebSocket + /actions persistence
│   ├── actions-bridge.js      #   page ↔ server action relay
│   ├── swarm.js               #   6-agent orchestrator, JEVS Gatekeeper pause
│   └── receipt.js             #   SHA-256 hash-chain receipts
├── sandboxes/                 # self-contained HTML pages
│   ├── kiro-boot.html         #   50s allocation boot sequence
│   ├── kiro-os.html           #   5-surface compact harness
│   ├── KIRO-OS-standalone.html#   full single-file harness
│   ├── dashboard.html … settings.html  # the 11 v1.6 sandboxes
│   ├── shipos.html            #   v2: Verse Control Tower + JEVS Gatekeeper
│   ├── kirogit.html           #   v2: commit graph UI
│   ├── apps.html              #   v2: v86 Alpine Linux boot + WASM shell
│   └── tahoe.html             #   v2: 64-App Tahoe Desktop
├── workers/                   # runtime.js (CommonJS+VFS), inference.js (WebGPU)
├── scripts/
│   ├── assemble-final.sh      # v2: copy, node --check, git prep
│   └── verify-receipt.js      # v2: SHA-256 chain verifier
├── tools/                     # bundle.mjs, make_registry.py, kiro-bridge.mjs
├── .kiro/                     # steering, specs, agents, hooks, powers
└── dist/KIRO-OS-standalone.html
```

## Transports

* **In-page JSON-RPC** — `KIRO.RPC.call(method, params)` / `callAsync`. 139 methods,
  JSON-RPC 2.0 envelopes, proper `-32600..-32603` errors.
* **WebSocket (optional)** — `ws://127.0.0.1:7778` on the unified server; the page
  attaches when `KIRO_BRIDGE_TOKEN` is set, otherwise it runs standalone.
* **Bridge stdio (optional)** — `tools/kiro-bridge.mjs` for real `kiro-cli acp`.

## v2 capability surface

* `did.*` — W3C DID creation, resolution, signature.
* `wallet.*` — key generation, address derivation, signed transfer (simulated).
* `email.*` — compose, send (loopback only), inbox.
* `whatsapp.*` — template send, inbound webhook simulator.
* `mobile.*` — SMS, push notification, device profile.
* `swarm.*` — spawn/pause/kill the 6-agent crew.
* `gatekeeper.*` — JEVS pause/resume/decide.
* `receipt.*` — write, verify, export.
* `kirogit.*` — commit, branch, log, graph.

All are registered in `assets/rpc.js` so the CLI, the Settings RPC console, and any
sandbox page can call them with the same envelope.
