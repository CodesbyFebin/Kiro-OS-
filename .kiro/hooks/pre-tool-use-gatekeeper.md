# Hook — pre-tool-use (JEVS Gatekeeper)

Triggers before any capability marked `irreversible: true` is dispatched.

## Behaviour

1. The orchestrator (`backend/swarm.js`) intercepts the call.
2. It emits `gatekeeper.pause` with `{ agent, capability, params, nonce, prevHash }`.
3. The Gatekeeper panel in `sandboxes/shipos.html` shows the proposed action and
   blocks the calling agent's turn.
4. A human clicks **Approve**, **Reject**, or **Modify**.
5. The decision is consumed exactly once via the nonce; the original parameters are
   compared byte-for-byte against the canonical form.
6. A SHA-256 receipt is written for both outcomes (`approved` or `rejected`).
7. The swarm resumes.

## Rejection reasons

* `nonce_replay` — the nonce was already consumed.
* `param_drift` — the canonical parameters differ from the approved ones.
* `expired` — the approval TTL has passed.
* `cross_workspace` — the approval was issued for a different workspace.
* `principal_mismatch` — the human principal differs from the one who approved.
