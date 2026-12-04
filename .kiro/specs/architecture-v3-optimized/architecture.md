# KIRO OS v3 — Optimized System Architecture

**Status:** Proposed  
**Style:** Modular monolith + durable worker fleet + replaceable providers  
**Objective:** Deliver a trustworthy Agentic Development OS without multiplying operational complexity.

## 1. Executive design

KIRO OS has one coherent product surface and three trust-separated runtime planes, supported by shared platform services:

- **Control plane:** identity, workspace, policy, planning, orchestration, approvals, budgets and API.
- **Execution plane:** isolated jobs, agents, tools, browser automation, WebVM and Git worktrees.
- **Evidence plane:** durable events, artifacts, test/scan outputs, approvals, signed receipts and independent verification.
- **Experience clients:** dashboard, CLI, IDE bridge and integrations use the same versioned API.
- **Platform foundation:** PostgreSQL, queue/outbox, artifact storage, secrets and observability.

The control plane never executes arbitrary agent code in its own process. Workers never decide their own permissions. The evidence plane never accepts an agent's textual assertion as proof of execution.

## 2. Logical topology

Dashboard / Kiro CLI / IDE Bridge
→ API Gateway
→ Identity + Workspace + Policy
→ Run Service + Transactional Outbox
→ Queue / Scheduler
→ Worker Supervisor
→ Capability Broker
→ Sandbox / Git / Browser / Model Providers
→ Artifact Store + Event Journal
→ Receipt Builder + Signer
→ Independent Verifier
→ Audit / Export / UI

Initial deployment:
- one web/API process,
- one or more worker processes,
- PostgreSQL,
- object storage (or content-addressed local store for single-user development),
- optional queue service; PostgreSQL-backed queue/outbox is sufficient initially.

Do not add Redis, Kubernetes, Kafka or separate network services until measured throughput or availability requirements justify them.

## 3. Trust boundaries

### B0 — Client boundary
Browser and CLI inputs are untrusted. Authenticate users, validate every request, authorize every resource access, and never trust client-provided user/workspace/role identifiers.

### B1 — Control-plane boundary
Trusted application code can plan and authorize work but must not execute untrusted repository code or arbitrary shell commands in-process.

### B2 — Worker boundary
Workers are orchestration components. They receive short-lived, run-scoped capabilities and cannot mint broader permissions.

### B3 — Sandbox boundary
Repository code, dependencies, browser pages and model-generated commands are untrusted. Use isolated workspaces, resource quotas, filesystem allowlists, network egress policy, process limits, deadlines and cleanup.

### B4 — Provider boundary
Git hosts, model providers, browser runtimes and remote sandbox providers are external dependencies. Validate responses, scope credentials, apply timeouts/retries and record provider identity/version.

### B5 — Evidence boundary
Artifacts and events are immutable once committed. Digests are computed by the evidence service from bytes, not supplied by the agent. Receipt signatures are created by a key service inaccessible to workers.

## 4. Bounded modules and ownership

| Module | Owns | Contract |
|---|---|---|
| Identity | users, sessions, workspace membership, roles | authenticate, authorize |
| Workspace | projects, repo grants, settings | getWorkspace, grantRepository |
| Policy | capability decisions, limits, approval rules | evaluate, issueCapability |
| Run | lifecycle, task graph, idempotency | createRun, transition, cancel |
| Planner | task decomposition and dependencies | plan, validatePlan |
| Scheduler | queue, leases, concurrency, retry | enqueue, lease, heartbeat |
| Worker | stage execution coordination | executeStage, reconcile, cleanup |
| Capability Broker | short-lived scoped grants | mint, revoke, audit |
| Sandbox | create/exec/files/snapshot/stop/destroy | SandboxProvider |
| Git | clone/status/diff/patch/commit/push/PR | GitProvider |
| Model Gateway | provider routing, usage and budgets | complete, stream, usage |
| Artifact | byte storage, metadata, content digest | put, get, verify |
| Event Journal | append-only ordered events | append, readAfter |
| Approval | immutable snapshots and decisions | request, decide, revalidate |
| Receipt | canonical receipt assembly and signing | build, sign |
| Verifier | schema, digest, signature, chain, evidence | verify |

Modules communicate through typed interfaces and domain events. Avoid direct access to another module's database tables except through documented read models.

## 5. Domain model

A **Run** is user intent and its policy envelope. A **Task** is a node in a dependency graph. A **Stage Attempt** is one concrete execution attempt. A **Sandbox** is an execution resource. An **Artifact** is immutable output bytes plus metadata. A **Receipt** is a signed summary referencing verified evidence.

Core entities:
- Workspace: owner, membership, policy version.
- RepositoryGrant: provider, repository identity, scopes, secret reference, expiry.
- Run: workspace, actor, idempotency key, status, plan digest, policy version.
- Task: run, parent, kind, status, input digest, dependencies.
- StageAttempt: task, attempt number, worker, adapter/version, times, exit code, error code.
- Sandbox: run, provider resource, image digest, quotas, state, expiry.
- Artifact: run, producer attempt, media type, byte size, SHA-256, storage key.
- Approval: run, snapshot digest, decision, actor, decision time, expiry.
- Event: run, monotonic sequence, type, actor, payload version, timestamp.
- Receipt: run, schema version, payload digest, previous digest, signer key ID, signature.

Use UUID/ULID identifiers, UTC timestamps, integer token/cost units and labelled hash algorithms.

## 6. Run lifecycle

CREATED → VALIDATING → PLANNED → QUEUED → RUNNING → AWAITING_APPROVAL → RESUMING → VERIFYING → SUCCEEDED

Exceptional states: REJECTED, FAILED, CANCELLED, TIMED_OUT, QUARANTINED.

Rules:
- Every transition is a database transaction with compare-and-swap on current state.
- Every transition appends an event through a transactional outbox.
- Retries create a new StageAttempt; they do not overwrite history.
- Cancellation is cooperative first, then force-stop after a deadline.
- Worker leases expire unless heartbeated; a reconciler recovers orphaned work.
- Success requires required stages to have actual successful results and evidence references.
- Missing adapters or unavailable providers cannot be interpreted as success.

## 7. Six-agent Crew

Keep agent roles as policy-constrained personas over shared tools, not six privileged autonomous services.

1. **Architect:** task graph, assumptions and acceptance criteria.
2. **Developer:** code changes in a run-scoped worktree.
3. **Tester:** declared test commands and captured output.
4. **Security Reviewer:** scanners and policy checks; can block but cannot waive findings.
5. **Verifier:** checks artifacts, test evidence, approvals and receipt consistency; cannot modify source.
6. **Coordinator/Release Agent:** summarizes and requests approval; cannot self-approve or bypass gates.

Each agent receives role/policy version, allowed capability IDs, input artifact references, time/token/cost limits, output schema and cancellation signal. Model output is untrusted. Parse structured output against schemas; do not execute arbitrary model-provided shell strings without policy mediation. Log tool calls with redaction, result digests, actor, capability and timestamps.

## 8. Capability and policy model

Example capabilities:
- repo.read
- repo.write_worktree
- git.commit
- git.push
- git.create_pr
- sandbox.exec
- sandbox.network.approved_domain
- browser.navigate.approved_domain
- artifact.read / artifact.write
- deploy.preview / deploy.apply

A capability is scoped to workspace, run, resource, operation, expiry and optional use count. Workers receive short-lived tokens from the broker. No agent gets raw provider credentials. Secrets are resolved just-in-time in adapters and never injected into model prompts or persisted logs.

Risk tiers:
- **R0 Read-only:** inspect files, status and docs.
- **R1 Reversible local changes:** edit worktree and run tests.
- **R2 External write:** push branch, open PR, publish preview; explicit approval.
- **R3 High impact:** production deploy, destructive migration, secret rotation or billing action; separate approval and optional two-person rule.

## 9. Sandbox and runtime strategy

Define SandboxProvider operations: create, inspect, exec, readFile, writeFile, snapshot, stop, destroy, health.

Provider tiers:
- **Browser WebVM (v86):** local x86 emulation for interactive demos and lightweight tasks. It is not a cloud VM and is not a hostile multi-tenant security boundary against the host browser.
- **Local worker sandbox:** isolated process/container for developer mode, with explicit limits; do not claim strong isolation unless the runtime provides it.
- **Remote microVM provider:** optional production provider for untrusted repository execution, with per-run resources and egress controls.

Every sandbox records image digest, provider, owner, quota, start/end, heartbeat, network/filesystem policy and cleanup result. Enforce CPU, memory, storage, process count, wall-clock timeout and maximum output bytes. Default network egress is denied; enable only approved domains. Clean up on success, error, timeout and cancellation.

## 10. Git and repository intake

Intake:
1. Parse URL with a standards-compliant URL parser.
2. Require HTTPS; reject embedded credentials, unsupported schemes and unexpected ports.
3. Apply provider/host allowlist or explicit workspace grant.
4. Resolve DNS and reject loopback, private, link-local, multicast and cloud metadata ranges; revalidate after redirects and at connection time.
5. Use least-privilege provider credentials; never embed tokens in URLs.
6. Clone into an isolated worktree and record repository identity and base commit SHA.

Git write flow:
1. Create branch/worktree from pinned base commit.
2. Apply agent patch.
3. Run formatting, tests, secret scan and policy checks.
4. Generate canonical diff and digest.
5. Show exact files, patch and requested external effects.
6. Create immutable approval snapshot.
7. On approval, re-check base commit, diff, evidence and policy digests.
8. Perform only approved action with idempotency key.
9. Record provider response and resulting commit SHA as evidence.

Never expose host Git credentials to arbitrary shell commands. Do not commit directly to protected branches by default.

## 11. Approval protocol

Canonical approval payload includes schema version, approval/run/workspace IDs, requester, repository identity, branch and base commit SHA, exact diff SHA-256, changed-file list, test and security evidence digests, requested effects, policy version, capability set, expiry and nonce.

Approval is valid only for this exact payload. Any diff, base commit, test result, scanner result, policy or requested action change invalidates it. Persist the decision before resuming. A UI button is not authorization; server-side policy revalidates every side effect.

## 12. Evidence, receipts and trust semantics

Evidence service stores actual bytes and computes SHA-256 itself. Metadata includes run/task/attempt, producer adapter/version, media type, byte size, created time, retention class and storage location. Verification re-hashes content.

Event journal uses monotonic per-run sequence numbers and append-only inserts. Use a transactional outbox so a committed state transition cannot lose its corresponding event.

Receipt v3 includes schema/canonicalization version, run/workspace identity, source repository and pinned commit, plan/policy/agent/adapter versions, ordered event digest, artifact digests, actual test commands/environment/exit codes/output digests, scanner identity/version/findings/report digests, approval snapshot/decision, previous receipt digest, signer key ID, algorithm and signature.

Trust labels:
- HASH_VALID: bytes match a digest.
- CHAIN_VALID: receipt links match a known chain head.
- SIGNATURE_VALID: signature matches a trusted public key.
- EVIDENCE_PRESENT: referenced artifacts are retrievable and digest-valid.
- TESTS_EXECUTED: runner evidence includes command, exit code and captured output.
- ZKVM_PROOF_VERIFIED: only when a real proof is generated and independently verified.

A hash does not prove execution. A signature proves signer authenticity, not correctness. A test report proves only what the recorded runner reported. The existing deterministic zkVM placeholder must be labelled STUB_NOT_PROOF.

## 13. Persistence, queue and event delivery

PostgreSQL is the source of truth. Use migrations and transactions for state, approvals, leases, events and receipt metadata. Use object storage for large artifacts. Use content-addressed keys and retention policies.

Start with PostgreSQL transactional outbox and a queue abstraction. A Postgres-backed queue is sufficient initially. Add a dedicated broker only when measured concurrency or latency requires it.

Worker delivery is at-least-once:
- every job has a stable idempotency key,
- every external write has a provider idempotency key or reconciliation procedure,
- retries are bounded with jitter,
- expired leases are reconciled,
- duplicate messages cannot duplicate external effects.

WebSocket/SSE is a projection of durable events, never the source of truth. Clients reconnect with last sequence and request missing events.

## 14. API contract

Version APIs under /api/v1. Require authenticated workspace context for every route. Use strict schemas, stable error codes, pagination, request IDs and idempotency keys.

Resources:
- /workspaces
- /workspaces/:workspaceId/runs
- /runs/:runId, /events, /tasks, /approvals, /artifacts, /receipt
- /sandboxes
- /repositories
- /git/status, /git/diff, /git/commit, /git/push, /git/pull-requests
- /providers/health

Do not expose a generic /exec endpoint. Command execution is a typed worker capability with allowlisted working directory, bounded command policy, deadline, output cap and audit record.

## 15. Dashboard mapping

| UI panel | Authoritative source | States |
|---|---|---|
| Crew | agent registry + task events | idle, queued, running, blocked, failed, completed |
| Sandboxes | provider inventory | creating, active, degraded, stopping, stopped, expired, failed |
| Git | Git provider | clean, changed, conflicted, approval-required, committed, pushed, PR-open |
| Approvals | approval service | pending, approved, rejected, expired, stale |
| Receipts | verifier | valid, invalid, incomplete, unverifiable, legacy, stub |
| CLI | same API and capabilities | authenticated, denied, running, completed, failed |
| Connection | health aggregator | healthy, degraded, unavailable |
| Usage | provider metrics | actual, provider-reported, estimated, unavailable |

Do not show fabricated RAM/token metrics. If a provider cannot supply a metric, show unavailable.

## 16. Observability and operations

Use structured JSON logs with trace/run/task/attempt IDs and redaction. Capture request latency/errors, queue wait, worker duration, sandbox lifecycle, model latency/usage provenance, approval wait, artifact failures and receipt outcomes.

Health endpoints distinguish liveness from readiness. Graceful shutdown stops intake, releases or finishes leases, cancels jobs safely and cleans sandboxes. Add backup/restore drills and retention enforcement.

## 17. Testing strategy

- Unit: state machine, policy evaluation, canonicalization, signatures and idempotency.
- Contract: sandbox/Git/model/artifact providers against shared suites.
- Integration: DB transactions, outbox, leases, retries and restart recovery.
- Security: SSRF, authz, WebSocket isolation, path traversal, secret leakage, prompt injection, egress and sandbox boundary tests.
- E2E: create run → execute real stages → inspect diff → approve → commit to test repo → verify receipt.
- Chaos: worker crash, duplicate queue delivery, DB outage, provider timeout, cancellation race and expired approval.
- Property-based: state transitions, serialization, digest stability, approval invalidation and event sequence invariants.

## 18. Performance and scale

Optimize for a single workspace and small team first: keep API requests short, enqueue long work, stream events, paginate, bound concurrency, cap logs/artifacts and use retention. Cache immutable metadata, never authorization decisions. Use read models for dashboard aggregates.

Scale API and workers independently. Do not shard the database or introduce a service mesh prematurely.

## 19. Migration strategy

1. Introduce domain interfaces and typed run/stage schemas without changing UI.
2. Replace synthetic stages with explicit adapters and honest unavailable states.
3. Add DB persistence and transactional event outbox.
4. Add worker process and lease/recovery.
5. Add real artifact bytes and receipt schema migration.
6. Add approval snapshot binding and server-side revalidation.
7. Add sandbox lifecycle and quotas.
8. Add Git provider APIs and bind UI tabs to real data.
9. Add auth/workspace isolation and security gates before public multi-user exposure.
10. Add optional remote microVM and real zkVM proof providers only when independently tested.

## 20. Production pilot acceptance

- All public routes and sockets enforce auth and workspace authorization.
- Untrusted repository code executes outside the API process.
- No synthetic success or fabricated metrics are used.
- All run state survives process restart.
- Every approval binds to exact side effects and is invalidated by changed inputs.
- Every successful run has actual artifacts and test evidence.
- Receipt hashes/signatures/evidence are independently checked.
- All sandboxes are quota-bound and cleaned up.
- Git writes are scoped, approved and auditable.
- Backup restore, crash recovery and security regression tests pass.

## 21. KIRO OS native boot and product shell

The user journey is terminal-first: **open terminal → run \`kiro-os boot\` → KIRO OS starts → browser enters KIRO OS Workspace**. This is a product-level launcher over the existing control, execution and evidence planes, not a new privileged runtime.

### Launcher boundary
- Project-owned executable: \`kiro-os\`.
- Do not overwrite, alias or impersonate the official \`kiro-cli\` executable.
- Detect official Kiro CLI and connect through supported ACP only when installed and configured.
- Standalone KIRO OS boot must work without Kiro CLI; optional bridge failure is DEGRADED, not a kernel boot failure.

### Boot services
1. Launcher preflight and configuration validation.
2. KIRO OS Core API.
3. KIRO OS Worker Supervisor.
4. KIRO OS Event Stream.
5. KIRO Runtime Registry and health inventory.
6. Kiro Evidence Store.
7. Optional Kiro CLI ACP Bridge.
8. KIRO OS Workspace browser shell.

### Native module names
- Kiro Launchpad — project and repository intake.
- KIRO Crew — task planning and agent execution.
- Kiro Workspaces — files, editor, terminal and preview.
- Kiro Runtime — WebVM/local/remote execution provider inventory.
- Kiro Browser — controlled browser and app preview.
- Kiro Model Hub — local/hosted model routing and actual usage.
- Kiro Gate — approval and policy service.
- Kiro Evidence — event journal, artifacts and verification.
- Kiro Receipt — exportable verified run result.
- Kiro Connect — Kiro CLI ACP, MCP and provider integrations.
- Kiro Settings — identity, policy and configuration.

### Boot truthfulness
Every startup check must be backed by a real probe and report READY, DEGRADED, SKIPPED or FAILED. Do not use artificial progress or prefilled green checks. The UI and terminal must show the same service state from the health API. See \`cli-launcher-contract.md\` and \`kiro-native-experience.md\` for detailed contracts.
