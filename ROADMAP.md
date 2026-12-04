# Roadmap

## Phase 0 — Contract baseline (current)

Freeze ownership, typed interfaces, security invariants, evidence semantics, database shape, and acceptance gates. Deliverable: this repository skeleton. Exit: contracts reviewable; no claim of runtime implementation.

## Phase 1 — Verifiable single-user vertical slice

One supported harness and one runtime. Implement policy evaluation, exact approval binding, event capture, transactional ledger append, and receipt derivation. Exit: ARCH-003/004/007/010 pass against real runtime evidence.

## Phase 2 — Durable workflow

Reconnectable sessions, task recovery, workspace snapshots, failure/unknown-side-effect handling, and e2e golden path. Exit: ARCH-001/002/005/012 pass.

## Phase 3 — Portability

Additional harness/runtime adapters, capability negotiation conformance, exportable receipts, and deterministic verification. Exit: unsupported capabilities fail closed; adapter conformance suite passes.

## Phase 4 — Team and commercial validation

Workspace membership, billing controls, audit export, admin policy, data retention, and security review. Exit: measured design-partner demand and production threat review.

No dates or completion percentages are asserted. Roadmap phases are conditional on evidence and capacity.
