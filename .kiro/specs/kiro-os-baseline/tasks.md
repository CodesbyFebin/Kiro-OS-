# Implementation Tasks — Ordered and Gated

## T0 — Baseline validation
- [ ] Typecheck shared contracts under strict TypeScript.
- [ ] Apply initial SQL migration to empty PostgreSQL 16.
- [ ] Review all seven plane boundaries and ADRs.

## T1 — Authorization and false-claim gate (first implementation slice)
- [ ] Implement canonical JSON serialization and SHA-256 parameter hashing.
- [ ] Implement atomic one-time approval nonce consumption.
- [ ] Enforce capability policy in Tool Gateway and runtime boundary.
- [ ] Capture runtime process exit code and output digest.
- [ ] Implement event-derived receipt projection.
- [ ] Pass ARCH-003, ARCH-004, ARCH-007, ARCH-010.

## T2 — Gateway vertical slice
- [ ] Pin ACP protocol version and selected harness versions.
- [ ] Implement stdio adapter with JSON-RPC framing and secret-safe process management.
- [ ] Persist negotiated capability snapshot.
- [ ] Implement session lifecycle and reconnect semantics.

## T3 — Runtime vertical slice
- [ ] Implement BrowserPod adapter against pinned SDK version.
- [ ] Probe and publish capabilities at startup.
- [ ] Test filesystem persistence, process cancellation, PTY output, network restrictions, and browser lifecycle.

## T4 — Durable orchestration and recovery
- [ ] Implement DAG validation and cycle prevention.
- [ ] Implement task/attempt FSM with durable checkpoints.
- [ ] Implement disconnect/reconnect, gateway restart, runtime crash, and unknown-side-effect paths.

## T5 — User-facing demo and evidence export
- [ ] Wire editor and terminal surfaces to real runtime capabilities.
- [ ] Implement approval UI as a view over server-side policy decisions.
- [ ] Implement receipt viewer with source links and explicit missing evidence.
- [ ] Record a demo from a clean environment; label all unimplemented portions.
