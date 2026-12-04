# KIRO OS v3.0 — Implementation roadmap

> Status: **M0 + M1 (partial) IMPLEMENTED** · M2–M13 SPEC / BLOCKED · Last updated: 2026-12-04

## Engineering constitution

Status values (per the v3.0 constitution):

- **SPEC** — designed but not built.
- **SCAFFOLD** — file exists, no real implementation.
- **STUB** — returns hardcoded data, no real behaviour.
- **PROTOTYPE** — works for the demo path, not production.
- **IMPLEMENTED** — real integration with named passing tests.
- **VERIFIED** — IMPLEMENTED + executed in the target environment.
- **BLOCKED** — depends on an external component that is not available.

No simulated action may be labelled `IMPLEMENTED`. No mock result may satisfy a
real integration gate.

## Milestone status

| Milestone | Deliverable                                               | Status         |
| --------- | --------------------------------------------------------- | -------------- |
| M0        | Re-audited v2.0 baseline                                  | VERIFIED       |
| M1        | KIRO-native identity + boot experience + CLI launcher    | IMPLEMENTED    |
| M2        | Authentication, WebSocket, static server, DOM security   | SPEC           |
| M3        | Unified API and PostgreSQL authoritative state            | SPEC           |
| M4        | Tool Gateway, policy and durable approvals                | SPEC           |
| M5        | Local Companion and real Kiro CLI ACP                     | BLOCKED        |
| M6        | MCP relay into actual runtime                             | SPEC           |
| M7        | BrowserPod and AlmostNode multiple sandbox management    | BLOCKED        |
| M8        | Genuine Kiro Git integration                              | SPEC           |
| M9        | Independent verifier and receipts                         | SPEC           |
| M10       | Kiro Crew, IDE and WebGPU integration                     | BLOCKED        |
| M11       | Actual MCP ecosystem and RAG                              | SPEC           |
| M12       | Complete browser dashboard integration                    | SPEC           |
| M13       | End-to-end golden path and CI enforcement                 | SPEC           |
| M14       | Release audit and production hardening                    | SPEC           |

## M1 — IMPLEMENTED

### What was done in this milestone

1. **KIRO-native identity** — UI text in `index.html`, `shipos.html`, `ide.html`,
   `kirogit.html`, `tahoe.html`, `crew.html`, `native.html` renamed per the brand
   table. Alias files created: `launchpad.html`, `gate.html`, `runtime.html`,
   `connect.html`, `terminal.html`. Backward-compatible (no file paths or RPC
   method names changed).

2. **`kiro-os` CLI launcher** (`scripts/kiro-os.js`) — `boot`, `status`, `stop`,
   `doctor`, `--help`. Real readiness probes against `/health`, `/receipts`,
   `/receipts/verify`, `/sandboxes/KIRO-OS-standalone.html`. PID file at
   `.kiro/runtime.pid`, log at `.kiro/runtime.log`.

3. **Boot experience** (`sandboxes/kiro-boot.html`) — replaced the 50-second
   scripted animation with real readiness probes. Each row goes `PENDING →
   PROBING → READY/FAILED` by hitting a live endpoint. Boot completes in ~2-4
   seconds. The "Enter KIRO OS Workspace" button activates only when all probes
   resolve.

4. **Workspace handoff** — `enter()` navigates to `KIRO-OS-standalone.html` after
   verifying the file exists via `HEAD`. Honest notice if the file is missing.

5. **Architecture spec docs** — `.kiro/specs/architecture-v3-optimized/` with
   this file, `architecture.md`, `kiro-native-experience.md`,
   `kiro-native-brand-system.md`, `cli-launcher-contract.md`.

6. **`/health` endpoint** — bumped version to `3.0.0`. Reports KIRO Crew agents,
   Kiro Receipt count + chain validity, Kiro Runtime surface count + standalone
   availability.

### Acceptance tests (passed)

- `node --check scripts/kiro-os.js` → ok
- `kiro-os boot` → all 8 probes READY, exit 0
- `kiro-os status` → reports KIRO Crew / Kiro Receipt / Kiro Runtime
- `kiro-os doctor` → all file/syntax/chain/arch/health checks pass
- `kiro-os stop` → SIGTERM, PID file removed
- Boot HTML in Chromium → all 8 probes READY, body.ready=true, 0 page errors
- `node scripts/verify-receipt.js` → chain valid
- `bash scripts/verify-arch.sh` → architecture gate passes

### Known limits (honest)

- The boot HTML probes do not (yet) pass their results to the workspace via
  URL params or postMessage. The workspace re-establishes its own connection.
- The `kiro-os boot` CLI does not (yet) auto-open the browser. The user clicks
  the printed URL.
- The deeper M2–M13 milestones are out of scope for M1.

## M2 — SPEC (security remediation)

Per the v2.0 audit (4.8/10), the critical security blockers are:

1. **Backend authentication is optional** when `KIRO_BRIDGE_TOKEN` is unset.
2. **Static server exposes repository root** (BUILD_REPORT.json is reachable).
3. **Same-origin iframe + `allow-scripts allow-same-origin`** weakens sandbox.
4. **`new Function` in the Worker runtime** is not a security boundary.
5. **Approval not enforced for all destructive ops** (`file.write`, `runtime.exec`, Git mutations).
6. **Receipt can be minted before execution is verified.**

M2 will:
- Make authentication mandatory in production (fail-startup if `KIRO_BRIDGE_TOKEN`
  unset and `NODE_ENV=production`).
- Bind to `127.0.0.1` by default (already done — `HOST=127.0.0.1`).
- Deny static access to dotfiles, `BUILD_REPORT.json`, `.env`, `db/`, `infrastructure/`.
- Establish separate origins (`app.kiro-os.localhost`, `sandbox.kiro-os.localhost`,
  `api.kiro-os.localhost`) — requires DNS / hosts file setup.
- Add a restrictive Content Security Policy.
- Remove inline event handlers from HTML templates.

Acceptance tests: `SEC-001` through `SEC-010` (10 security gates).

## M3 — SPEC (unified control plane)

Consolidate the browser-first app and the TypeScript control-plane architecture
into a modular monolith (Fastify + PostgreSQL 16 + Zod). The browser app talks
to the control plane through a typed client. Existing packages
(`packages/shared-contracts`, `packages/orchestration`, `packages/tool-fabric`,
etc.) are completed rather than replaced.

## M4 — SPEC (Tool Gateway)

`packages/tool-fabric/src/tool-gateway.ts` — the single authority for executing
capabilities. All paths (ACP, MCP, browser actions, Git, file ops, terminal,
model tool calls) route through it. No fallback executor.

## M5 — BLOCKED (Kiro CLI ACP)

Implement a local Companion that supervises the real Kiro CLI ACP process.

**Blocked on:** the real `kiro-cli` binary being installed and authenticated in
this environment. The mock ACP integration (7 checks) is in `scripts/test-ws.js`
and `tools/kiro-bridge.mjs`.

Reference: https://kiro.dev/docs/cli/acp/

## M6 — SPEC (MCP relay)

Connect the actual Kiro CLI harness to the KIRO OS MCP Tool Gateway. Build
`kiro-os-runtime-mcp` with filesystem, process, Git, approval, evidence, and
capability-inspection tools.

## M7 — BLOCKED (BrowserPod + AlmostNode)

Real multi-sandbox management with BrowserPod and AlmostNode adapters.

**Blocked on:** the BrowserPod SDK and AlmostNode runtime being available and
licensed for this environment. The v86 surface is a simulated Alpine boot log,
not a real WASM kernel.

Reference: https://browserpod.io/docs/overview · https://almostnode.dev/docs/security.html

## M8 — SPEC (real Git)

Replace the simulated KiroGit commit graph with genuine `git` operations in a
supported sandbox runtime. The current `assets/kirogit.js` computes SHA-256
hashes over descriptive metadata and calls them commits — that is honest about
being a simulation but is not a real Git commit.

## M9 — SPEC (independent verifier)

A verifier that runs separately from the agent, uses a read-only snapshot, runs
the required tests through a trusted execution path, and rejects agent-only
success statements. `ARCH-007` is the immutable test: agent says "all tests
passed", captured exit code is 1, receipt must say `testsPassed: false`.

## M10 — BLOCKED (Kiro Crew + IDE + WebGPU)

Integrate the actual Kiro Crew installation and the Kiro IDE through supported
OS integrations. WebGPU local model is wired but unverified in this sandbox
(no GPU).

## M11 — SPEC (MCP ecosystem + RAG)

Turn the static MCP catalogue into real connectors (Filesystem, GitHub,
Playwright, Brave Search, Fetch, Context7, Firecrawl, …). Replace fake RAG
counters with a real ingestion → embedding → vector-index → retrieval →
grounded-answer pipeline.

## M12 — SPEC (dashboard integration)

Preserve the existing dark visual identity. Top navigation: Workspace, Agents,
Sandboxes, Approvals, Receipts, Knowledge, MCP Servers, Models, Settings.
Left: Kiro Crew. Center: WebVM Sandbox Center. Right: Kiro Git. Bottom: Kiro
CLI console. Plus a dedicated Trust Center view.

## M13 — SPEC (end-to-end golden path)

The 10-step golden-path demonstration (open → connect CLI → start sandboxes →
create workspace → submit task → execute change → demonstrate denial →
demonstrate approval → execute and test → verify and commit). No mocks.

## M14 — SPEC (release audit)

`BUILD_REPORT.md`, `BUILD_STATUS.json`, `IMPLEMENTATION_STATUS.md`,
`SECURITY_REVIEW.md`, `RELEASE_CHECKLIST.md`, `docs/audit/final-audit.md`,
`docs/release/acceptance-evidence.md`, `docs/architecture/implemented-vs-planned.md`.
Every feature lists status, implementation files, test command, test result,
target environment, evidence path, limitations, outstanding dependencies.
