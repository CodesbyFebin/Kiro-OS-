# Spec — Kiroween 2026 Submission

## Requirements (EARS format)

### Mandatory compliance
- WHEN a judge opens the repo, THEN a root LICENSE file SHALL be present and detectable as MIT.
- WHEN a judge scans the repo root, THEN a .kiro/ directory SHALL be present and committed.
- WHEN a judge views the submission on Devpost, THEN a public YouTube demo video under 3 minutes SHALL be linked.
- WHEN the GitHub repo is viewed, THEN it SHALL be public with an open-source LICENSE.

### Functional
- WHEN a user pastes a GitHub repo URL into ShipOS, THEN the system SHALL create a task, run a local recon, and display live swarm progress.
- WHEN the swarm reaches the publish step, THEN the JEVS Gatekeeper SHALL pause execution until a human approves or rejects.
- WHEN the user approves, THEN the system SHALL generate a Problem-Solved Receipt with a verifiable chain hash.
- WHEN the user clicks Verify Chain, THEN all 5 receipt checks SHALL pass and be displayed.
- WHEN the user clicks Export Bundle, THEN a JSON file containing the full evidence bundle SHALL download.
- WHEN opened in Chrome 113+, THEN the WebGPU Local (1.5B) model SHALL be selectable from the model picker.
- WHEN opened without Chrome/WebGPU, THEN the system SHALL fall back to Local Stub and label it clearly.
- WHEN a user deploys an app via the Apps section, THEN it SHALL receive a live URL and a sandboxed preview.

### Best Kiro Crew App bonus
- WHEN judged for the Crew bonus, THEN 6 named agents SHALL be described in .kiro/steering/agents.md with their coordination pattern.

## Design

See .kiro/steering/product.md and .kiro/steering/tech.md.

## Tasks

- [x] Core runtime (workers/runtime.js, 45 shims)
- [x] RPC surface (assets/rpc.js, 139 methods)
- [x] kiro-bridge.mjs (ACP gateway, loopback, token auth)
- [x] ShipOS pipeline (backend/orchestrator/swarm.js)
- [x] JEVS Gatekeeper (swarm.js resolveGatekeeper)
- [x] Problem-Solved Receipt (backend/verification/receipt.js)
- [x] Verse Control Tower UI (sandboxes/shipos.html)
- [x] Apps hosting layer (sandboxes/apps.html)
- [x] WebGPU model (workers/inference.js — Qwen2.5-Coder 1.5B)
- [x] 4 personalities (Kiro Dev, Research, Ops, Ghost Writer)
- [x] .kiro/ directory (steering, specs, hooks)
- [x] LICENSE (MIT)
- [ ] Demo video — record and upload to YouTube
- [ ] Devpost submission — link repo + video + select Crew bonus
