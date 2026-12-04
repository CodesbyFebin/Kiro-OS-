# Steering — Agents (v2.0)

The harness ships six first-class agents. Each is a personality + skill set + policy
profile + workspace layout, applied atomically. The swarm runs as one orchestrator
(`backend/swarm.js`) with a JEVS Gatekeeper pause in front of every irreversible
action.

## The six

| Agent | Role | Default policy | What it can do |
|---|---|---|---|
| **Architect** | plans the work, writes specs, breaks tasks | deny destructive | spec.*, file.read, kb.search, kirogit.commit |
| **Builder** | writes code, runs it in the worker runtime | allow runtime.exec, deny egress | runtime.exec, file.write, registry.install |
| **Verification** | runs tests, reads artifacts, signs receipts | read-only, deny write | tests.run, evidence.read, receipt.write |
| **Security** | reviews policy, scans approvals, flags replay | deny all destructive | policy.read, approval.read, gatekeeper.pause |
| **Crew** | coordinates the other five, owns the turn loop | spawn/pause/kill only | swarm.*, session.*, kiro.* |
| **Ghost Writer** | drafts narratives, demos, README, Devpost copy | deny exec, allow file.write | file.write, kb.search, catalog.list |

## JEVS Gatekeeper

Every call to a capability marked `irreversible: true` (`file.delete`,
`approval.consume`, `wallet.transfer`, `whatsapp.send`, `gatekeeper.decide`) is
intercepted by the Gatekeeper. The orchestrator:

1. Pauses the swarm.
2. Emits a `gatekeeper.pause` event with the proposed action, the calling agent, and
   the canonical parameters.
3. Waits for a human decision (`approve` / `reject` / `modify`).
4. On `approve`, consumes the one-time nonce and executes exactly once.
5. On `reject` or `modify`, no execution; the rejection is itself a receipt.
6. Either way, writes a SHA-256 receipt to the chain.

Replay attacks, parameter drift, expired grants, and cross-workspace approvals are
rejected by `backend/receipt.js` before the Gatekeeper even sees the decision.

## Honest limits

* The swarm runs in-browser by default; the agents are simulated planners, not
  hosted LLMs. They produce real receipts but their "thinking" is deterministic.
* To plug a real model in, set `KIRO_MODEL=glm-5` (or `qwen2.5`) and a key in
  Settings — the orchestrator routes the turn through `workers/inference.js` or the
  hosted provider, and the Gatekeeper pause still applies.
