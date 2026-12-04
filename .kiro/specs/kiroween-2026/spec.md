# Spec — KIROWEEN 2026 Submission

## Requirements (EARS)

1. **WHEN** a visitor opens `index.html`, **THE** system **SHALL** present a unified
   top-bar launcher with seven live surfaces plus a Boot Replay.
2. **WHEN** any surface is selected, **THE** system **SHALL** switch to it without a
   page reload and without breaking relative asset paths.
3. **WHEN** the Harness Workspace surface is active, **THE** system **SHALL** boot
   the 11-sandbox desktop with the 139-method JSON-RPC bus available.
4. **WHEN** the ShipOS surface is active, **THE** system **SHALL** show the 6-agent
   swarm and the JEVS Gatekeeper pause panel.
5. **WHEN** the KiroGit surface is active, **THE** system **SHALL** render the commit
   graph from `localStorage` state and accept new commits.
6. **WHEN** the WebVM Linux surface is active, **THE** system **SHALL** show a v86
   Alpine Linux boot log and a shell prompt; the UI **SHALL** say clearly when the
   kernel is simulated versus a real WASM boot.
7. **WHEN** the SHA-256 Ledger surface is active, **THE** system **SHALL** list every
   receipt and let the visitor verify the chain offline with `scripts/verify-receipt.js`.
8. **WHEN** the Tahoe surface is active, **THE** system **SHALL** render a desktop
   with a dock of 64 launchable apps, each opening a believable window.
9. **WHEN** an agent attempts an irreversible action, **THE** JEVS Gatekeeper
   **SHALL** pause the swarm and require a human decision.
10. **WHEN** a decision is made, **THE** system **SHALL** write a SHA-256 receipt
    chained to the previous one, with the action, decider, parameters, nonce, and
    previous hash.

## Design

The unified shell is a single `index.html` that hosts a top-bar with seven buttons
and an `<iframe>` stage. Selecting a button sets the iframe `src` to the matching
sandbox page; the iframe is the only owner of its own state. The launcher itself
holds the JSON-RPC bridge so any sandbox can call `KIRO.RPC.call('receipt.write', …)`
without caring which surface is mounted.

Receipts are stored in `localStorage['kiro-os.v2.receipts']` as a JSONL string. The
optional `backend/server.js` mirrors the same stream to disk under
`./evidence/receipts.jsonl` and broadcasts new receipts over WebSocket.

## Tasks

- [x] Copy 1.6.0 base into v2 work tree.
- [x] Add `kiro-boot.html`, `kiro-os.html`, `KIRO-OS-standalone.html` to `sandboxes/`.
- [x] Author `.kiro/steering/{product,tech,agents}.md`.
- [x] Author `.kiro/specs/kiroween-2026/spec.md` (this file).
- [ ] Author `backend/{server,actions-bridge,swarm,receipt}.js`.
- [ ] Author `assets/{kirogit,native-capabilities}.js`.
- [ ] Author `sandboxes/{shipos,kirogit,apps,tahoe}.html`.
- [ ] Author `scripts/{assemble-final.sh,verify-receipt.js}`.
- [ ] Author master `index.html` with unified top-bar launcher.
- [ ] Author v2.0 `README.md`.
- [ ] Run `scripts/assemble-final.sh` and verify all `node --check` passes.
- [ ] Package as `KIRO-OS-v2.0.zip`.
