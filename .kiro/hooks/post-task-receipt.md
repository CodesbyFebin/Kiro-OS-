# Hook — post-task evidence (SHA-256 receipt)

Triggers after every agent turn that produced a side effect (file write, registry
install, gatekeeper decision, kirogit commit, wallet transfer, message send).

## Behaviour

1. `backend/receipt.js` collects the event envelope from the orchestrator.
2. It computes `sha256(prevHash + canonical(event))` and appends to the chain.
3. The receipt is stored in `localStorage['kiro-os.v2.receipts']` as a JSONL line:
   `{ seq, ts, agent, capability, params, outcome, nonce, prevHash, hash }`.
4. If `backend/server.js` is reachable, the same line is POSTed to `/actions` and
   fanned out over WebSocket to every attached client.
5. `scripts/verify-receipt.js` replays the chain from the JSONL file and asserts
   every `hash` matches `sha256(prevHash + canonical(event))`.

## Problem-solved receipt

A receipt whose `outcome` is `solved` AND whose `capability` is one of
`{ tests.run, evidence.write, kirogit.commit, gatekeeper.decide }` is labelled a
**Problem-Solved Receipt** and surfaces in the SHA-256 Ledger surface with a green
checkmark and a one-line claim ("test suite ARCH-007 passed", "feature X committed",
"approval A consumed"). The claim is the receipt's `params.claim` field; if absent,
the receipt is honest and shows the raw capability.
