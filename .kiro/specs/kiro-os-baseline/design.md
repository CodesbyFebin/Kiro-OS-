# Design — Kiro OS Baseline v1.0

## Design principles

- One owner per plane; dependencies point through explicit contracts.
- External harness handles agent turns; orchestrator handles project-level work.
- No execution in browser UI or control-plane gateway process.
- Capability snapshots are versioned; unknown is unavailable.
- Tool policy is checked before execution and re-checked at the runtime boundary.
- Receipts are projections of captured events, never agent assertions.

## Plane boundaries

| Plane | Owns | Must not own |
|---|---|---|
| Surface | Rendering, human decisions, event projection | Execution, secret custody, policy evaluation |
| Gateway | Authentication, sessions, transport, capabilities, normalized events | Planning, tool execution, approval decisions |
| Orchestration | Task DAG, assignment, scheduling, independent verification, recovery | Harness turn loop, shell, transport |
| Runtime adapter | Backend selection, lifecycle, capabilities | Agent reasoning, policy, evidence derivation |
| Execution fabric | Process/filesystem/network/resource isolation | Approval policy, model context, receipts |
| Tool fabric | Capability registry, scoped invocation | Unrestricted credentials, approval decisions |
| Trust/persistence | Authorization records, ledger, receipts, audit, durable state | Model calls, execution, agent-generated truth claims |

## Data flow

1. User submits a project-level spec.
2. Orchestrator validates and persists task graph.
3. Gateway initializes external harness and stores returned protocol version/capability data.
4. Harness requests a tool operation through Tool Gateway.
5. Policy engine returns deny, approval-required, or allow; the runtime independently checks the authorization proof.
6. Execution runtime emits captured process/output events.
7. Ledger appends events with transactionally serialized per-workspace sequence and hash chain.
8. Verification worker reads immutable captured artifacts from a separate verification context.
9. Receipt projector emits claims and limitations; it does not infer missing evidence.

## Approval binding

Canonical approval tuple: workspace ID, authenticated human principal, capability, canonical parameter hash, issued-at, expiry, unique nonce, and approval ID. Nonce consumption must be atomic. A successful UI decision is a recorded decision, not authority to bypass runtime policy.

## Persistence

PostgreSQL stores control-plane metadata. Runtime filesystem and artifact bytes are stored separately. Transactional outbox links durable state mutation to event publication. Ledger writes serialize through a workspace head row; hash continuity is verified in the same transaction.

## Failure semantics

Session disconnect does not imply runtime termination. Runtime loss may produce unknown side effects. Task cancellation is not rollback. Failed verification rejects a VERIFIED receipt. Signing/attestation is not in the baseline.

## Protocol compatibility

Do not treat Kiro-specific extension fields as standard ACP fields. Store the raw initialize response alongside a parsed, version-specific capability view. Transport kind is connection metadata, not agent capability. Pin a protocol version and conformance tests before implementing an adapter.

## Security gate implementation contracts

- ARCH-003: `GuardedRuntimeBoundary` checks capability policy before invoking the process-provider interface.
- ARCH-004: `ApprovalAuthority` retrieves server-held approval bindings and compares canonical parameters before execution.
- ARCH-007: `generateReceipt` projects scoped runtime test records; agent narrative cannot establish success.
- ARCH-010: the in-memory test store consumes a nonce once; PostgreSQL uses `consume_approval_nonce` for durable atomic consumption.

These are testable prototypes. Production release remains blocked until the BrowserPod adapter and PostgreSQL store use these paths and integration gates pass.
