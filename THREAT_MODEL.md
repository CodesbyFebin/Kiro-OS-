# Threat Model — Baseline v1.0

## Assets

Workspace source and artifacts; user credentials and provider tokens; task/session state; runtime capability; approvals; event ledger; receipts; model/provider configuration; billing and quota metadata.

## Trust boundaries

Browser UI ↔ control plane; control plane ↔ harness; tool gateway ↔ runtime; runtime ↔ external network; user principal ↔ agent identity; ledger writer ↔ database/object storage; verification worker ↔ captured artifacts.

## STRIDE summary

| Threat | Example | Required control |
|---|---|---|
| Spoofing | Agent impersonates human approver | Authenticated human principal; separate agent identities |
| Tampering | Approval params altered after decision | Canonical binding hash; runtime re-check; one-time nonce |
| Repudiation | Tool action absent from audit | Durable append-only events and transactional outbox |
| Information disclosure | Secret leaks into model context or logs | Secret broker; short-lived scoped handles; log redaction |
| Denial of service | Runaway process or event flood | Runtime quotas, backpressure, rate limits, cancellation semantics |
| Elevation of privilege | Agent uses shell to bypass UI policy | Tool gateway and runtime-side authorization; deny by default |

## Agent-specific threats

- Agent claims tests passed when process exited non-zero.
- Agent modifies operation parameters after approval.
- Agent attempts destructive operation through an alternate tool (for example, delete semantics through a version-control command).
- Agent exploits unadvertised harness capability or silently falls back.
- Agent injects malicious tool descriptions or workspace instructions.
- Agent replays an approval or uses a different workspace/principal.
- Agent causes partial side effects before cancellation or runtime failure.

## Mandatory controls

Policy capabilities, not command-string deny-lists, are the authorization primitive. Approval binds workspace, principal, capability, canonical params hash, expiry, and nonce; nonce consumption is atomic and one-time. Runtime boundary independently validates authorization. Test execution for verification occurs in a constrained clean snapshot and is recorded as a distinct run. Secrets never enter agent context. Cross-workspace isolation must be tested, not inferred.

## Residual risk

Browser-based runtimes inherit browser-origin, storage, extension, device, and provider dependencies. A hash chain does not establish a trusted clock, trusted runtime, trusted event source, or correctness of the verification method. These remain explicit residual risks until threat review and implementation evidence exist.
