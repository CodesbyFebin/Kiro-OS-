# Kiro OS Baseline v1.0 — File Manifest

Every file below has one primary status. `PENDING` is a gate state, not a pass. `PROTOTYPE` identifies executable reference logic used by acceptance tests but not yet integrated into production runtime or durable storage. No production capability is declared implemented.

| Marker | Meaning |
|---|---|
| `SPEC` | Written specification or operating guidance. |
| `SCAFFOLD` | Compilable structural code without product business logic. |
| `STUB` | Explicit `NOT_IMPLEMENTED` boundary. |
| `PROTOTYPE` | Executable reference logic used by tests; not production-wired. |
| `GATE` | Release-blocking acceptance check. |
| `PENDING` | Gate not yet demonstrated; never treated as a pass. |

| Path | Status | Purpose |
|---|---|---|
| `MANIFEST.md` | `SPEC` | Per-file status inventory and pending gate record. |
| `BUILD_REPORT.json` | `SCAFFOLD` | Machine-readable archive build summary; not a test report. |
| `.editorconfig` | `SPEC` | Authoritative written specification or operating guidance. |
| `.env.example` | `SPEC` | Authoritative written specification or operating guidance. |
| `.github/ISSUE_TEMPLATE/bug.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `.github/ISSUE_TEMPLATE/feature.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `.github/PULL_REQUEST_TEMPLATE.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `.github/workflows/arch-gates.yml` | `GATE` | Acceptance gate; todo/skipped is pending, not passing. |
| `.github/workflows/ci.yml` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `.gitignore` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/agents/architect.json` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/agents/builder.json` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/agents/crew.json` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/agents/security.json` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/agents/verification.json` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/hooks/post-task-evidence.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/hooks/pre-tool-use-policy.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/powers/evidence-review.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/specs/kiro-os-baseline/design.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/specs/kiro-os-baseline/requirements.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/specs/kiro-os-baseline/tasks.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/steering/architecture.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/steering/security.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `.kiro/steering/testing.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `.nvmrc` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `ARCHITECTURE.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `BUSINESS_MODEL.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `CAPABILITY_MATRIX.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `CHANGELOG.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `CODE_OF_CONDUCT.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `CONTRIBUTING.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `EVIDENCE_MODEL.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `LICENSE` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `README.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `ROADMAP.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `SECURITY.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `THREAT_MODEL.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `apps/browser-client/next-env.d.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/browser-client/next.config.mjs` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/browser-client/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/browser-client/src/app/layout.tsx` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/browser-client/src/app/page.tsx` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/browser-client/src/app/workspace/[id]/page.tsx` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/browser-client/src/components/AgentConsole.tsx` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/browser-client/src/components/ApprovalCenter.tsx` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/browser-client/src/components/CapabilityBanner.tsx` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/browser-client/src/components/CodeEditor.tsx` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/browser-client/src/components/ReceiptViewer.tsx` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/browser-client/src/components/Terminal.tsx` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/browser-client/src/components/WorkspaceNavigator.tsx` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/browser-client/src/lib/acp-client.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/browser-client/src/lib/capability-guard.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/browser-client/src/lib/event-stream.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/browser-client/tsconfig.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/control-plane/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/control-plane/src/config.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/control-plane/src/db/client.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/db/migrations.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/events/event-collector.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/events/hash-chain.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/control-plane/src/events/ledger-writer.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/gateway/acp-gateway.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/gateway/capability-negotiator.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/control-plane/src/gateway/session-lifecycle.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/gateway/transport-stdio-shim.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/gateway/transport-websocket.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/gateway/transport-worker.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/orchestrator/checkpoint.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/orchestrator/spec-decomposer.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/orchestrator/supervisor.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/orchestrator/task-graph.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/control-plane/src/policy/approval-binding.ts` | `PROTOTYPE` | Canonical binding and one-time in-memory test-store logic; PostgreSQL adapter pending. |
| `apps/control-plane/src/policy/policy-engine.ts` | `PROTOTYPE` | Deny-by-default capability policy evaluation used by runtime-boundary tests. |
| `apps/control-plane/src/policy/rules.ts` | `PROTOTYPE` | Explicit MVP capability rules; path and runtime integration still pending. |
| `apps/control-plane/src/receipts/receipt-generator.ts` | `PROTOTYPE` | Scoped event-derived receipt projector; ledger ingress and verifier integration pending. |
| `apps/control-plane/src/receipts/verification-client.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/control-plane/src/server.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/control-plane/tsconfig.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/harness-worker/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/harness-worker/src/index.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `apps/harness-worker/tsconfig.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `apps/landing/README.md` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `db/migrations/0001_init.sql` | `SPEC` | Authoritative written specification or operating guidance. |
| `db/migrations/0002_ledger.sql` | `SPEC` | Authoritative written specification or operating guidance. |
| `db/migrations/0003_receipts.sql` | `SPEC` | Authoritative written specification or operating guidance. |
| `db/seeds/dev.sql` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `demo/fixtures/project/README.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `demo/fixtures/project/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `demo/fixtures/project/test-fixture.mjs` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `demo/fixtures/spec.e2e.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `demo/golden-path.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `demo/scripts/run-demo.sh` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `docs/adr/0001-seven-plane-architecture.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `docs/adr/0002-acp-protocol-vs-transport.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `docs/adr/0003-evidence-derived-from-events.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `docs/adr/0004-browserpod-capability-matrix.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `docs/adr/0005-modular-monolith-mvp.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `docs/diagrams/planes.mmd` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `docs/diagrams/state-machines.mmd` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `docs/runbooks/incident-response.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `docs/runbooks/receipt-verification.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `evidence/README.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `evidence/sample-receipt.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `infrastructure/docker/Dockerfile.control-plane` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `infrastructure/docker/docker-compose.yml` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `infrastructure/policies/approval.policy.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `infrastructure/policies/egress.allowlist.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `infrastructure/terraform/README.md` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/agent-registry/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/agent-registry/src/index.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `packages/approval-engine/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/approval-engine/src/index.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `packages/evidence-ledger/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/evidence-ledger/src/index.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `packages/git-engine/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/git-engine/src/index.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `packages/harness-gateway/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/harness-gateway/src/index.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `packages/model-router/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/model-router/src/index.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `packages/orchestration/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/orchestration/src/index.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `packages/policy-engine/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/policy-engine/src/index.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `packages/runtime-adapters/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/runtime-adapters/src/index.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `packages/shared-contracts/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/shared-contracts/src/acp.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/shared-contracts/src/capabilities.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/shared-contracts/src/contracts.test.ts` | `GATE` | Acceptance gate; todo/skipped is pending, not passing. |
| `packages/shared-contracts/src/events.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/shared-contracts/src/index.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/shared-contracts/src/planes.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/shared-contracts/src/policy.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/shared-contracts/src/receipt.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/shared-contracts/src/state-machines.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/shared-contracts/src/task-graph.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/shared-contracts/tsconfig.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/tool-fabric/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/tool-fabric/src/index.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `packages/ui/package.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/ui/src/index.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `packages/ui/tsconfig.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `playwright.config.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `pnpm-workspace.yaml` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `runtimes/browserpod/README.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `runtimes/browserpod/adapter.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `runtimes/cloud-sandbox/README.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `runtimes/cloud-sandbox/adapter.stub.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `runtimes/self-hosted/README.md` | `SPEC` | Authoritative written specification or operating guidance. |
| `runtimes/self-hosted/adapter.stub.ts` | `STUB` | Explicit NOT_IMPLEMENTED boundary; blocked on named dependency. |
| `scripts/bootstrap.sh` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `scripts/make-skeleton.sh` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `scripts/verify-arch.sh` | `GATE` | Acceptance gate; todo/skipped is pending, not passing. |
| `tests/arch/ARCH-matrix.spec.ts` | `GATE` | Acceptance gate; todo/skipped is pending, not passing. |
| `tests/e2e/golden-path.spec.ts` | `GATE` | Acceptance gate; todo/skipped is pending, not passing. |
| `tests/red-before-green/ARCH-007.expected-red.md` | `GATE` | Acceptance gate; todo/skipped is pending, not passing. |
| `tests/security/ARCH-003-unauthorized-shell.test.ts` | `GATE` | Executable denial-before-process test; full Vitest run not yet recorded. |
| `tests/security/ARCH-004-approval-binding.test.ts` | `GATE` | Executable exact-parameter and human-approver tests; full Vitest run not yet recorded. |
| `tests/security/ARCH-007-false-test-report.test.ts` | `GATE` | Executable runtime-evidence and independent-verifier tests; full Vitest run not yet recorded. |
| `tests/security/ARCH-010-approval-replay.test.ts` | `GATE` | Executable single-use and concurrent replay tests; full Vitest run not yet recorded. |
| `tsconfig.base.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `turbo.json` | `SCAFFOLD` | Real starter content; not a complete product feature. |
| `vitest.config.ts` | `SCAFFOLD` | Real starter content; not a complete product feature. |


| `apps/control-plane/src/security/canonical-params.ts` | `PROTOTYPE` | Deterministic JSON canonicalization and SHA-256 parameter binding for approval tests. |
| `apps/control-plane/src/security/guarded-runtime.ts` | `PROTOTYPE` | Authorization-before-execution reference boundary; BrowserPod integration pending. |
| `db/migrations/0004_approval_nonce.sql` | `SPEC` | Durable one-time nonce consume function and immutable approved-binding guard. |
| `docs/security-gates.md` | `SPEC` | Gate semantics, acceptance coverage, and production-integration blockers. |

## Known pending gates

- ARCH-003, ARCH-004, ARCH-007, and ARCH-010 now have executable acceptance cases and testable reference logic. The full Vitest suite has not been run in this environment; all four remain release-blocking until CI and production integration pass.
- `apps/control-plane/src/security/guarded-runtime.ts`, `apps/control-plane/src/security/canonical-params.ts`, `apps/control-plane/src/policy/approval-binding.ts`, `apps/control-plane/src/policy/policy-engine.ts`, `apps/control-plane/src/policy/rules.ts`, and `apps/control-plane/src/receipts/receipt-generator.ts` are prototypes for the gate tests, not production-wired implementations.
- BrowserPod runtime, ACP session transports, PostgreSQL approval store, durable ledger writer, and isolated verifier remain stubs or unintegrated dependencies.
- The initial SQL schema contains 18 tables. The ledger trigger serializes workspace appends through a head row; deployment testing is still required.
- The BrowserPod capability matrix is a documentation review dated 2026-12-03, not a runtime probe.

## Status rule

A file status never substitutes for test evidence. A gate marked todo/skipped is pending, not passing. A scaffold does not become a working feature merely because it compiles.
