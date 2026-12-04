# KIRO OS v3 — Implementation Roadmap

## Release -1 — KIRO OS native boot and rebrand (P0)
- [ ] Implement the project-owned `kiro-os` executable and package `bin` mapping.
- [ ] Implement `kiro-os boot`, `status`, `stop`, `doctor`, `open`, `run`, `version` and `help`.
- [ ] Build real preflight probes and health-driven boot output; no simulated progress.
- [ ] Start API, worker and event stream with readiness checks and graceful shutdown.
- [ ] Detect official Kiro CLI and connect through supported ACP when available; keep standalone boot working without it.
- [ ] Open the KIRO OS Workspace after successful startup; support headless and `--no-open` modes.
- [ ] Rebrand primary UI navigation, page titles, CLI output, docs and empty/error states using the KIRO-native naming map.
- [ ] Keep legacy routes and labels as compatibility aliases only where required.
- [ ] Add launcher tests for clean install, missing Kiro CLI, port conflict, startup failure, offline mode and shutdown.

**Exit:** a user can run `kiro-os boot`, see truthful boot checks, and enter the actual KIRO OS Workspace; optional Kiro CLI integration is accurately detected.

This plan sequences the architecture to avoid building UI integrations on simulated services.

## Release 0 — Safety and truthfulness (P0)
- [ ] Inventory API routes, socket events, side effects and trust boundaries.
- [ ] Add strict schemas, stable error envelopes, request IDs and body limits.
- [ ] Add authentication and workspace/resource authorization to REST and WebSocket/SSE.
- [ ] Harden repository intake against SSRF, unsafe redirects, embedded credentials and private IPs.
- [ ] Replace simulated stage results, fixed test counts, fake usage and synthetic scanner findings with real results or explicit unavailable states.
- [ ] Define run state machine and transactional transitions.
- [ ] Persist approval decision before resume; reject stale snapshots.
- [ ] Test that missing/failed adapters cannot produce success.

**Exit:** safe local pilot; no false-green run states; all exposed routes authorized.

## Release 1 — Durable core (P1)
- [ ] Add PostgreSQL schema/migrations for workspaces, runs, tasks, attempts, approvals, leases, events and receipts.
- [ ] Add transactional outbox and ordered event journal.
- [ ] Add queue abstraction backed initially by PostgreSQL.
- [ ] Add worker process, leases, heartbeats, cancellation, bounded retry and restart reconciliation.
- [ ] Add idempotency keys to run creation and external side effects.
- [ ] Add backup/restore and retention tests.

**Exit:** process restarts do not lose runs; duplicate delivery does not duplicate external effects.

## Release 2 — Evidence and trust (P1)
- [ ] Store actual artifact bytes; compute and verify digests in artifact service.
- [ ] Capture real command, environment, exit code and output digest for tests/scans.
- [ ] Introduce receipt v3 canonical payload and legacy verifier support.
- [ ] Add signing key custody, key IDs, rotation and offline signature verification.
- [ ] Separate hash, chain, signature, evidence, test-execution and zkVM proof status.
- [ ] Mark current zkVM placeholder STUB_NOT_PROOF.

**Exit:** independent verifier validates receipt integrity and retrieves/hashes referenced artifacts.

## Release 3 — Execution infrastructure (P2)
- [ ] Define provider contracts and conformance test suites.
- [ ] Add sandbox lifecycle inventory, quotas, TTL, network policy and cleanup.
- [ ] Treat browser v86 as local emulation, not a remote security boundary.
- [ ] Add isolated worker/worktree for repository execution.
- [ ] Add optional remote microVM provider behind the same interface.
- [ ] Add resource accounting with measured/provider-reported/unavailable provenance.

**Exit:** untrusted code is not run in API process; every sandbox is bounded and cleaned.

## Release 4 — Git workflow (P2)
- [ ] Add workspace-scoped repository grants and secret references.
- [ ] Implement status, log, diff and branch read APIs.
- [ ] Implement isolated worktree patch application and conflict handling.
- [ ] Add secret scan, policy checks and exact diff digest.
- [ ] Add approval-gated commit, push and PR operations with idempotency.
- [ ] Record provider response and resulting commit SHA as evidence.

**Exit:** Git panel reads live provider data and writes only approved changes.

## Release 5 — Experience integration (P3)
- [ ] Connect Crew cards to durable task and stage-attempt state.
- [ ] Connect sandbox cards to provider inventory and measured resource data.
- [ ] Connect approvals and receipts to authoritative services.
- [ ] Connect CLI and IDE bridge to same API and capability model.
- [ ] Add sequence-aware event streaming and reconnect/resync.
- [ ] Add empty, loading, degraded, offline and permission-denied states.

**Exit:** every visible status has an authoritative source and integration test.

## Release 6 — Production hardening (P4)
- [ ] Add unit, contract, integration, security, migration, E2E and chaos suites.
- [ ] Add property-based tests for state machine, approvals, receipts and event ordering.
- [ ] Add SBOM, dependency/secret scanning and signed build artifacts.
- [ ] Add structured observability, alerts, backup restore and incident runbooks.
- [ ] Add accessibility, keyboard navigation and responsive tests.
- [ ] Publish threat model, data retention, security and trust-claim documentation.

**Exit:** release gates pass and operational recovery is rehearsed.

## First sprint recommendation
1. Inventory and secure the current API.
2. Remove simulated success paths.
3. Implement state-machine tests.
4. Make approval snapshot immutable and revalidated.
5. Add integration tests for failure, timeout, cancellation and restart.

Do not start with microservices, service mesh, a UI rewrite or zkVM integration. Those do not address the highest current risks.