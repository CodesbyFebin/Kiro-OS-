# Security Policy

## Scope

This repository contains testable security-boundary prototypes, not a production enforcement service. The BrowserPod adapter and durable PostgreSQL approval store are not yet wired to the prototypes. Do not connect real user secrets or production workloads.

## Reporting

Report suspected vulnerabilities privately to the maintainers through the repository security advisory workflow. Include affected commit, impact, reproduction, and mitigations. Do not include live credentials or other users’ data.

## Security invariants

- Deny by default at policy and execution boundaries.
- Approval Center is a user interface, not an enforcement point.
- Approvals bind exact workspace, principal, capability, parameters, expiry, and one-time nonce.
- Tool execution occurs outside the browser UI thread and Gateway process.
- Event hashes prove record integrity only, not the truth of the event.
- Agent narrative is not evidence of test success.

See `THREAT_MODEL.md`, `.kiro/steering/security.md`, and `docs/security-gates.md`.
