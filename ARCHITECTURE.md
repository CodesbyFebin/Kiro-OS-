# Kiro OS — Architecture Baseline v1.0

## Frozen decisions

| Decision | Direction | ADR |
|---|---|---|
| Architecture | Seven-plane ownership model | 0001 |
| Surface | Thin browser client; no execution or policy authority | 0001 |
| Harness | External ACP-speaking process; harness owns agent-turn lifecycle | 0002 |
| Transport | ACP protocol separated from transport adapters; stdio is the current default path | 0002 |
| Capability use | Negotiated and versioned; undeclared means unavailable | 0002 |
| Orchestration | Project task graph, scheduling, assignment, replanning; no model turn loop | 0001 |
| Authorization | Deny-by-default policy at tool gateway and runtime boundary | 0003 |
| Evidence | Derived from captured runtime and ledger events; four claims remain separate | 0003 |
| Primary runtime | BrowserPod adapter is the proposed MVP target; actual adapter is a stub | 0004 |
| Cloud runtime | E2B adapter is a post-MVP stub | 0004 |
| Control plane | Modular monolith plus separate execution processes | 0005 |
| Persistence | PostgreSQL control metadata plus runtime/object filesystem | 0001 |

## Seven planes and ownership

1. **Surface:** rendering, interaction, human decisions, event projections. Must never own execution, long-lived secrets, or policy evaluation.
2. **Harness Gateway:** session lifecycle, transport adaptation, authentication, capability negotiation, event normalization, reconnect. Must never own project planning, tool execution, or approval decisions.
3. **Orchestration:** task graph, spec decomposition, agent assignment, scheduling, cross-session coordination, independent verification, replanning. Must never implement an agent turn loop, shell execution, or transport management.
4. **Runtime Adapter:** backend selection, runtime lifecycle, capability reporting. Must never own agent reasoning, approval policy, or evidence derivation.
5. **Execution Fabric:** process isolation, filesystem, resource limits, network enforcement. Must never own approval policy, agent context, or receipt generation.
6. **Tool Fabric:** capability registration, tool execution, credential scoping. Must never expose unrestricted credentials or decide approvals.
7. **Trust & Persistence:** authorization records, evidence ledger, receipts, audit, workspace and session state. Must never treat agent-generated claims as truth or run model calls.

## Five corrections carried into this baseline

- ACP is a protocol, not a universal WebSocket transport. Kiro CLI documents ACP over stdin/stdout. The ACP v2 repository describes stdio as the primary transport and a remote transport as a separate RFD. WebSocket and Worker channels are Kiro OS adapters, not assumptions about core ACP.
- Harness owns turn execution and the model/tool loop. Kiro OS orchestration owns project-level tasks; there must not be two competing agent loops.
- Authorization is enforced outside the agent trust domain, at both the tool gateway and execution/runtime boundary. UI approval is necessary but not sufficient.
- Evidence integrity and truth are separate. A hash chain cannot prove source authenticity, runtime integrity, or test quality.
- BrowserPod is a browser-hosted WebAssembly microVM, not an unrestricted remote Linux VM. Capabilities are runtime-reported and versioned; unknowns remain unknown.

## Critical flow

```mermaid
flowchart TD
  U[User / Browser Surface] --> G[ACP Gateway]
  G --> H[External Harness]
  O[Project Orchestrator] --> G
  H --> T[Tool Gateway]
  T --> P[Policy Engine]
  P -->|deny| L[Event Ledger]
  P -->|approval pending| A[Approval Center]
  A -->|bound human decision| P
  P -->|allow after runtime re-check| R[Runtime Adapter]
  R --> X[Execution Fabric]
  X --> E[Captured runtime events]
  E --> L
  L --> V[Independent Verification]
  V --> Q[Receipt Projection]
  Q --> U
```

## State semantics

- `APPROVED` does not mean executed.
- `COMPLETED` does not mean independently verified.
- `VERIFIED` does not mean cryptographically signed.
- `ATTESTED` does not mean mathematically proven.
- Cancellation may have side effects; record `UNKNOWN_SIDE_EFFECT` where outcome cannot be established.

## MVP boundary

The proposed demo may include a BrowserPod adapter, one ACP transport, a project task graph, three policy rules, event capture, a receipt projection, and a browser client. This repository contains interfaces and scaffolds only. E2B, self-hosted runtimes, marketplace, model-router UI, team workspaces, signing, and Kubernetes are out of scope.

## Persistence and concurrency

PostgreSQL is authoritative for control-plane metadata. Runtime filesystems and artifact storage are separate. Ledger appends must serialize per workspace using a transactional head row; an ordinary uniqueness constraint alone does not guarantee monotonic continuity under concurrency. State changes that publish events use a transactional outbox.
