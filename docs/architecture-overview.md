# Architecture overview

Paths in this historical design document are relative to the repository root. See the root README for verified release scope.

## Table of Contents

1. [Why KIRO OS](#1-why-kiro-os)
2. [Comparison](#2-comparison)
3. [Seven-Plane Architecture](#3-seven-plane-architecture--state-machines)
4. [AI Indexing & Context Engine](#4-full-ai-indexing--context-engine-architecture)
5. [The 26 Sandboxed Applications](#5-the-19-sandboxed-applications--surfaces)
6. [Kiro Crew & Master KiroGit](#6-kiro-crew-multi-agent-orchestration--20-feature-master-kiroGit)
7. [Security, JEVS & Threat Model](#7-security-architecture-jevs-gatekeeper--threat-model)
8. [Cryptographic Evidence Ledger](#8-cryptographic-evidence-ledger-sha-256-receipts--risc-zero-zkvm)
9. [139-Method JSON-RPC Bus & 45 VFS Shims](#9-139-method-json-rpc-bus--45-nodejs-20-vfs-shims)
10. [.kiro/ Spec-Driven Development](#10-kiro-spec-driven-development--kiroween-2026-integration)
11. [Repository Index](#11-complete-233-file-repository-index--manifest)
12. [Quickstart, Verification & Deployment](#12-quickstart-verification-commands--deployment)
13. [License](#license)

---

## 1. Why KIRO OS

Kiro, Cursor, Windsurf and Copilot run agents **in your IDE, on your host, with your credentials**.
KIRO OS inverts that:

- **Agent reasoning never touches the host.** It proposes. A human approves. Only then does code run — in a null-origin sandbox.
- **A recorded action is not an executed action; an executed action is not a verified action.**
- **Every verified action is sealed** into a SHA-256 hash chain you can verify offline, with no server, no account, no trust.

---

## 2. Comparison

| Capability | KIRO OS | Kiro IDE (AWS) | Cursor | Windsurf | Copilot / Others |
|---|---|---|---|---|---|
| Non-Bypassable Human Gatekeeper | Yes (JEVS parameter-hash bound) | Optional confirmation | Auto-applies file edits | Per-tool approve toggle | Workspace-level RBAC |
| Null-Origin Code Execution Sandbox | Yes (`<iframe sandbox="allow-scripts">`) | Container isolation | Same-origin WebContainer | Host process execution | Container isolation |
| Cryptographic Execution Receipts | Yes (SHA-256 hash chain + zkVM stub) | Session logs only | None | Conversation history | Audit logs |
| In-Browser Verifiable Git (KiroGit) | Yes (20 features + Merkle tree proofs) | Host git CLI | Basic file tree | Host git CLI | Host git CLI |
| Native .kiro/ Spec & Hook Engine | Yes (specs, steering, hooks, powers) | None | None | `.clinerules` only | None |

---

## 3. Seven-Plane Architecture & State Machines

KIRO OS separates concerns across seven strictly decoupled architectural planes (`docs/adr/0001-seven-plane-architecture.md` and `docs/diagrams/planes.mmd`) so untrusted agent reasoning or sandboxed code can never escalate privileges into the control plane or evidence ledger:

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ PLANE 1: EXPERIENCE & WORKSPACE SHELL (index.html · tahoe.html · 19 Apps)    │
│  • Unified Top Launcher · Kiro Dark/Light Theme · CSP + Trusted Types        │
└──────────────────────────────────────┬───────────────────────────────────────┘
│ Typed postMessage (Origin/Source Validated)
┌──────────────────────────────────────▼───────────────────────────────────────┐
│ PLANE 2: MULTI-AGENT ORCHESTRATION (crew.html · shipos.html · swarm.js)      │
│  • 6 Crew Personalities · Vibe/Spec/Strict Modes · #Slash Skills             │
└──────────────────────────────────────┬───────────────────────────────────────┘
│ 139-Method JSON-RPC 2.0 Bus (assets/rpc.js)
┌──────────────────────────────────────▼───────────────────────────────────────┐
│ PLANE 3: POLICY & JEVS GATEKEEPER (approval-binding.ts · canonical-params.ts)│
│  • Parameter-Hash Binding · Atomic Nonce Consumption · PreToolUse Exit 2     │
└──────────────────────────────────────┬───────────────────────────────────────┘
│ Authorized Invocation Token
┌──────────────────────────────────────▼───────────────────────────────────────┐
│ PLANE 4: ISOLATED EXECUTION RUNTIMES (workers/runtime.js · v86 · Sandbox)    │
│  • Null-Origin Iframe · Web Worker VFS (45 Shims) · v86 Alpine Linux WASM    │
└──────────────────────────────────────┬───────────────────────────────────────┘
│ Artifacts, Diffs & Stdout Digests
┌──────────────────────────────────────▼───────────────────────────────────────┐
│ PLANE 5: VERIFIABLE VERSION CONTROL (kirogit.html · assets/kirogit.js)       │
│  • Isolated Task Branches · Merkle Tree Hash · OWASP Scan · Agent PRs        │
└──────────────────────────────────────┬───────────────────────────────────────┘
│ Sealed Event Envelope
┌──────────────────────────────────────▼───────────────────────────────────────┐
│ PLANE 6: CRYPTOGRAPHIC EVIDENCE LEDGER (backend/receipt.js · evidence/)      │
│  • 64-Char SHA-256 Hash Chain · JSONL Append-Only Store · zkVM Journal Bind  │
└──────────────────────────────────────┬───────────────────────────────────────┘
│ Authenticated Loopback WS / ACP
┌──────────────────────────────────────▼───────────────────────────────────────┐
│ PLANE 7: HOST BRIDGE & SELF-HOSTED ADAPTERS (tools/kiro-bridge.mjs · server) │
│  • Sanitized Env · Origin Allowlist · Local kiro-cli ACP · Ollama :11434     │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Truth-in-Execution State Machine (`docs/diagrams/state-machines.mmd`)

Every agent task progresses through a deterministic state machine that enforces the core invariant: **A recorded action is not an executed action; an executed action is not a verified action.**

1. **PROPOSED** → Agent emits a structured tool intent (`file.write`, `sandbox.exec`, `git.merge`, `crew.spawn`).
2. **POLICY_EVALUATED** → `.kiro/steering/` and `approval.policy.json` check capability rules (deny > ask > allow).
3. **JEVS_PAUSED** → Execution halts; canonical SHA-256 parameter hash + 120s TTL nonce are presented to the human operator.
4. **EXECUTING_SANDBOXED** → Upon explicit human approval, the nonce is atomically consumed and code runs inside the null-origin sandbox or VFS worker.
5. **VERIFIED_SEALED** → Exit code 0, stdout digest, and Merkle file-tree hash are hashed with `prevHash` to mint a permanent Problem-Solved Receipt.

---

## 4. Full AI Indexing & Context Engine Architecture

KIRO OS includes a deterministic, zero-hallucination AI Indexing & Context Routing Pipeline designed to keep multi-agent context windows lean (< 1.5 KB base system footprint) while providing instant symbol, dependency, and policy recall across large workspaces.

### 4.1 Four-Stage Workspace Indexing Pipeline (ReconAgent + CodeGraph AST)

When a repository or /workspace snapshot is loaded into KIRO OS, ReconAgent and the workspace indexer execute four deterministic passes:

**Pass 1 — Structural File & Merkle Tree Discovery (`vfs.tree` / `assets/kirogit.js`):**
- Walks all files in `/workspace` and `.kiro/`, filtering ignored build directories (`node_modules`, `.git`, `dist`).
- Computes a sorted SHA-256 content digest per file and a deterministic Merkle Tree Root (`computeTreeHash`). Any subsequent file edit invalidates only the modified file's index entry rather than re-indexing the entire project.

**Pass 2 — Lightweight AST & Symbol Extraction (`codegraph-ast` skill):**
- Parses TypeScript, JavaScript, JSON, and Markdown files using fast regex/token scanners in `workers/runtime.js` to extract:
  - **Exported Symbols:** `export function`, `export class`, `export const`, `interface`, and `type` declarations with exact line numbers.
  - **Dependency Edges:** `import ... from` and `require(...)` module graphs to compute blast radius before any agent edits a shared module.
  - **Security & Secret Signatures:** Scans every indexed file against OWASP secret patterns (`AKIA...`, `sk-...`, `-----BEGIN PRIVATE KEY-----`) and flags high-risk sinks (`eval`, `innerHTML`, `child_process`).

**Pass 3 — .kiro/ Context Classification & Inclusion Routing:**
- Indexes all configuration files under `.kiro/` according to Kiro's four inclusion modes:
  - `inclusion: always` (`.kiro/steering/security.md`, `product.md`, `tech.md`, `agents.md`, `architecture.md`, `testing.md`): Injected into every agent turn's system preamble.
  - `inclusion: fileMatch` (e.g. `**/*.ts`, `backend/**/*.js`): Dynamically attached only when the active editor tab or target diff matches the glob pattern.
  - `inclusion: manual` (`#security-audit`, `#spec`, `#receipt`): Loaded on demand when invoked via #slash-commands in the IDE or Crew prompt box.
  - `inclusion: auto` (`.kiro/powers/evidence-review.md`): Activated automatically when user intent matches the Power's semantic description.

**Pass 4 — Slice-Based Context Packing & Token Budgeting:**
- Instead of dumping raw repositories into the LLM prompt, agents query indexed slices via JSON-RPC (`file.read` with line ranges, `kirogit.diff`, `evidence.list`) while the top-bar Live Token & Cost Meter tracks input/output token consumption in real time.

### 4.2 Hybrid Multi-Model Inference Router (`assets/model.js` & `workers/inference.js`)

| Tier | Provider / Runtime | Endpoint / Engine | Use Case & Fallback Behavior |
|---|---|---|---|
| Tier 1 (Offline GPU) | WebGPU (Qwen2.5-Coder) | In-browser WebGPU compute shaders (`workers/inference.js`) | Zero-network code completion, type stripping, and AST summarization directly on client hardware. |
| Tier 2 (Local Host) | Ollama Local Daemon | `http://127.0.0.1:11434` | Runs local Llama / Qwen / DeepSeek weights with zero cloud telemetry; falls back gracefully if daemon is offline. |
| Tier 3 (Host CLI) | Kiro CLI via ACP Bridge | `ws://127.0.0.1:8787` (`tools/kiro-bridge.mjs`) | Connects browser workspace to authenticated local `kiro-cli acp` sessions with sanitized environment variables. |
| Tier 4 (BYOK Gateways) | kiro2cc / Kiro-Go Pool | Anthropic/OpenAI-compatible local proxy | Multi-provider routing with real-time token/credit metering and strict JEVS approval gates on every tool call. |

---

## 5. The 26 Sandboxed Applications & Surfaces

All 26 interactive surfaces in `sandboxes/` are accessible from the unified master shell (`index.html`) or individually as standalone modules:

| # | Sandbox File | Size | Primary Function & Key Capabilities |
|---|---|---|---|
| 01 | `sandboxes/ide.html` | 89.5 KB | Full-Stack Sandboxed IDE: Kiro Dark/Light themes, /workspace + .kiro/ tree, ▶ run file inside a null-origin `<iframe sandbox="allow-scripts">`, ⌘S snapshot + SHA-256 receipt, strip types, Vibe / Spec / Strict modes, and #slash-skills. |
| 02 | `sandboxes/crew.html` | 49.2 KB | Kiro Crew Multi-Agent Orchestrator: Spawn up to 6 concurrent agents (Recon, Coder, Security, Verifier, Gatekeeper, Receipt), inspect DID identities, toggle skill passports (Allowed / Blocked), and trigger global Pause All. |
| 03 | `sandboxes/kirogit.html` | 43.5 KB | Master KiroGit (20 Features): In-browser commit graph, task branches, semantic diff viewer, OWASP secret scanner, Agent PRs with JEVS approval merge, time-travel rollback, cherry-pick, and WebCrypto Merkle/Receipt chain audit. |
| 04 | `sandboxes/kiro-os.html` | 124.5 KB | Core Agentic Browser Harness: Multi-pane workspace (Plan, IDE, CLI, Web, Mobile, Crew, Evidence, Permissions) powered by the 139-method JSON-RPC bus. |
| 05 | `sandboxes/KIRO-OS-standalone.html` | 296.9 KB | Zero-Dependency Single-File Distribution: Self-contained offline build bundling CSS, runtime shims, and UI into one portable HTML file (`dist/KIRO-OS-standalone.html`). |
| 06 | `sandboxes/kiro-boot.html` | 27.0 KB | Kernel Allocation & Boot Sequence: Animated WebAssembly / VFS / RPC / Gatekeeper hardware probe with seamless transition into `kiro-os.html`. |
| 07 | `sandboxes/tahoe.html` | 25.9 KB | Tahoe Desktop Environment: Windowed desktop manager with dock, menu bar, live system telemetry, and multi-app windowing. |
| 08 | `sandboxes/dashboard.html` | 22.9 KB | Mission Control & Telemetry Dashboard: Real-time swarm status, token/credit burn, pending JEVS approvals, and receipt throughput. |
| 09 | `sandboxes/apps.html` | 22.1 KB | WebVM & App Launcher (v86 Alpine Linux): Boots x86 Alpine Linux in WebAssembly alongside curated developer micro-apps. |
| 10 | `sandboxes/cli.html` | 15.0 KB | kirosh POSIX + Node 20 VFS Terminal: Interactive shell (`ls`, `cat`, `touch`, `rm`, `node`, `npm install`, `npm ls`, `kirogit`, `rpc`) with null-origin node execution and JEVS approval prompts. |
| 11 | `sandboxes/shipos.html` | 14.6 KB | ShipOS Control Tower: Release pipeline board (Plan → Build → Verify → JEVS Gate → Ship) with swarm voting and deployment readiness checks. |
| 12 | `sandboxes/settings.html` | 13.5 KB | System & Policy Configuration: Configure Ollama endpoints, origin allowlists, Strict Mode defaults, and bridge pairing tokens. |
| 13 | `sandboxes/native.html` | 12.6 KB | Native Capabilities Syscall Console: Interactive tester for DID identity generation, Wallet credit ledger, Email, and WhatsApp loopbacks — all receipt-logged. |
| 14 | `sandboxes/browser.html` | 12.4 KB | Sandboxed Web Preview & DOM Inspector: Safe preview frame for agent-generated web apps with origin isolation. |
| 15 | `sandboxes/mobile.html` | 12.2 KB | Mobile Companion & Remote Approval Viewport: Responsive mobile simulator for reviewing JEVS approval cards and session status on the go. |
| 16 | `sandboxes/evidence.html` | 9.5 KB | Cryptographic Evidence & Receipt Explorer: Visual hash-chain inspector verifying `prevHash` links, test digests, and zkVM journal bindings. |
| 17 | `sandboxes/registry.html` | 8.8 KB | Agent, Skill & Power Registry: Searchable catalog of `.kiro/agents/`, `.kiro/powers/`, and MCP tool definitions (`assets/registry.json`). |
| 18 | `sandboxes/knowledge.html` | 8.8 KB | Workspace Knowledge & Steering Graph: Visualizes `.kiro/steering/` rules, ADRs, and indexed codebase symbols. |
| 19 | `sandboxes/mcp.html` | 7.0 KB | MCP Relay & Tool Fabric Monitor: Inspects Model Context Protocol tool schemas, invocation counts, and policy verdicts. |

---

## 6. Kiro Crew Multi-Agent Orchestration & 20-Feature Master KiroGit

### 6.1 The 6 Kiro Crew Personalities (`sandboxes/crew.html` & `.kiro/agents/`)

Every agent spawned in Kiro Crew receives a deterministic `did:kiro:<16-hex>` identifier, a scoped workspace directory, and explicit CAN / CANNOT skill boundaries:

| Agent Personality | Scoped Workspace | Allowed Skills | Explicit Restrictions (CANNOT) |
|---|---|---|---|
| ReconAgent | /workspace | codegraph-ast, fs-read | Cannot modify files, run shell commands, or access external network. |
| CodeAgent | /workspace/src | ts-refactor, vfs-write | Cannot write directly to main, modify `.kiro/hooks/`, or touch `.env/.key`. |
| SecurityAgent | /workspace | owasp-scan, secret-audit | Cannot execute arbitrary code or read host `~/.ssh` credentials. |
| VerifierAgent | /workspace/tests | sandbox-exec, receipt-mint | Executes strictly inside null-origin iframe; cannot access parent DOM/cookies. |
| GatekeeperAgent | /.kiro/hooks | policy-eval, gate-pause | Cannot auto-approve mutations; blocks unapproved writes with exit code 2. |
| ReceiptAgent | /evidence | sha256-chain, zkvm-bind | Append-only ledger access; cannot delete or rewrite historical receipt hashes. |

### 6.2 Master KiroGit — All 20 Built-In Verifiable Features (`sandboxes/kirogit.html`)

| # | Feature Syscall | Description |
|---|---|---|
| 01 | `git.initWorkspace` | Initializes a genesis workspace with a deterministic SHA-256 Merkle tree root. |
| 02 | `git.createTaskBranch` | Creates an isolated task branch (`task/<role>-<id>`) so main stays clean. |
| 03 | `git.commitTask` | Seals staged VFS files, author DID, and test stdout into an atomic commit object. |
| 04 | `git.diffSemantic` | Computes line-by-line additions and deletions against the parent commit snapshot. |
| 05 | `git.openAgentPR` | Opens a structured Agent Pull Request containing diff stats, DID signature, and OWASP status. |
| 06 | `git.approveAndMergePR` | Pauses at JEVS Gatekeeper; upon human sign-off, runs sandbox verification and merges to main. |
| 07 | `git.rollbackToCommit` | Time-travel checkout restoring the entire shared VFS to any historical commit snapshot. |
| 08 | `git.cherryPickVerified` | Imports a single verified commit's file changes onto the active branch with a new receipt. |
| 09 | `git.verifyCommitLineage` | Walks every commit from HEAD to GENESIS, recomputing both Merkle trees and commit hashes via WebCrypto. |
| 10 | `git.exportGitBundle` | Exports a portable JSON archive containing the full commit graph, branches, and receipt chain. |
| 11 | `jevs.interceptMutation` | Hard-pauses merge and destructive operations until explicit human approval. |
| 12 | `receipt.mintProblemSolved` | Generates a 64-character SHA-256 Problem-Solved Receipt linked to `previousReceiptHash`. |
| 13 | `security.scanOWASP` | Scans staged file contents for leaked API keys, private keys, and injection patterns before merge. |
| 14 | `verifier.sandboxTest` | Executes workspace JS inside `<iframe sandbox="allow-scripts">` and binds stdout to the commit. |
| 15 | `did.signCommitAuthor` | Stamps every commit with a deterministic `did:kiro:...` Decentralized Identifier. |
| 16 | `crew.roleAttribution` | Tracks provenance across architect, builder, verification, security, crew, and ghost_writer. |
| 17 | `vfs.sharedSync` | Synchronizes VFS file edits live across the Commit Graph, VFS Editor, IDE, and CLI. |
| 18 | `merkle.treeDigest` | Produces a canonical sorted-key SHA-256 hash of all workspace files on every commit. |
| 19 | `zkvm.journalStub` | Binds the commit's Merkle root to a RISC Zero zkVM journal digest field for external proof verification. |
| 20 | `audit.tamperDetection` | Immediately flags CHAIN TAMPERED if a single byte in any historical commit or file is altered. |

---

## 7. Security Architecture, JEVS Gatekeeper & Threat Model

KIRO OS implements defense-in-depth across browser, control-plane, and host-bridge boundaries (`THREAT_MODEL.md`, `SECURITY.md`, `docs/security-gates.md`):

### 7.1 Security Hardening Controls

- **Null-Origin Code Execution (`<iframe sandbox="allow-scripts">`):** Untrusted workspace code in `sandboxes/ide.html`, `sandboxes/cli.html`, and `sandboxes/kirogit.html` runs inside a hidden srcdoc iframe with `allow-scripts` only (`allow-same-origin` is intentionally omitted). Executed code has a null origin and cannot read `localStorage`, cookies, bridge tokens, or parent DOM nodes.
- **DOM XSS Elimination:** Dynamic rendering across `ide.html`, `crew.html`, `kirogit.html`, and `cli.html` constructs elements via `document.createElement()` and assigns untrusted strings strictly via `.textContent` — preventing malicious agent responses, commit messages, or filenames from executing JavaScript.
- **Parameter-Bound Atomic Approvals (`approval-binding.ts` & `canonical-params.ts`):** Every JEVS approval request hashes the canonicalized `{ capability, workspaceId, params }` payload with a single-use cryptographic nonce and 120-second TTL (`db/migrations/0004_approval_nonce.sql`). Modifying a target path or payload after approval invalidates the signature (ARCH-004 & ARCH-010).
- **Hardened WebSocket & HTTP Control Plane (`backend/server.js` & `backend/ws-shim.js`):** Enforces explicit Origin allowlists (`127.0.0.1:3000`, `localhost:3000`), `EventEmitter.on('close')` lifecycle cleanup, payload limits, and `Authorization: Bearer` header authentication (never passing secrets in URL query strings).
- **Sanitized Host ACP Companion (`tools/kiro-bridge.mjs`):** Spawns `kiro-cli acp` with a minimal allowlisted environment (`PATH`, `HOME`, `LANG`) so host cloud credentials and bridge tokens are never inherited by child processes.

### 7.2 Automated Security Architecture Gates (`tests/security/`)

| Test Suite | Threat Mitigated | Verification Behavior |
|---|---|---|
| `ARCH-003-unauthorized-shell.test.ts` | Unauthorized host shell escape | Confirms `child_process` and raw sockets are blocked inside browser VFS workers unless explicitly routed through an approved host gateway. |
| `ARCH-004-approval-binding.test.ts` | Parameter tampering post-approval | Verifies that mutating `file.write` path or content after human sign-off rejects execution due to canonical parameter hash mismatch. |
| `ARCH-007-false-test-report.test.ts` | Agent hallucinating passing tests | Ensures a Problem-Solved Receipt cannot claim `verified: true` without a matching non-empty execution digest from the sandbox runner. |
| `ARCH-010-approval-replay.test.ts` | Replay of consumed approval tokens | Confirms single-use approval nonces are atomically deleted upon first consumption and rejected on replay. |

---

## 8. Cryptographic Evidence Ledger, SHA-256 Receipts & RISC Zero zkVM

Every verified action in KIRO OS appends a tamper-evident JSON record to `evidence/receipts.jsonl` (and updates `evidence/sample-receipt.json`), verifiable offline with zero network access via `node scripts/verify-receipt.js`.

### Canonical Receipt Schema (`packages/shared-contracts/src/receipt.ts`)

```json
{
  "receiptId": "rcpt-2026-12-04-0005",
  "taskId": "kiroween-golden-path",
  "executionMode": "EXECUTED_SANDBOX_VERIFIED",
  "agentDid": "did:kiro:8f4e2a91c03b7d12",
  "approvedBy": "operator@jevs-gatekeeper",
  "approvalNonceHash": "4a8b9c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b",
  "merkleTreeRoot": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  "testExitCode": 0,
  "zkvmJournalDigest": "7c211433f02071597741e6ff5a8ea34789abbf43",
  "previousReceiptHash": "3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b",
  "receiptHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "timestamp": "2026-12-04T13:45:00.000Z"
}
```

### Offline Chain Verification (`scripts/verify-receipt.js`)

```bash
node scripts/verify-receipt.js

# Output:
# [OK] Verified 5/5 SHA-256 Problem-Solved Receipts in evidence/receipts.jsonl
# [OK] Genesis anchor valid · Zero hash breaks · Ready for audit
```

---

## 9. 139-Method JSON-RPC Bus & 45 Node.js 20 VFS Shims

KIRO OS exposes a unified 139-method JSON-RPC 2.0 bus (`assets/rpc.js`) and 45 Node.js 20 POSIX runtime shims (`workers/runtime.js`) across all 26 sandboxes:

| Namespace | Method Count | Representative Syscalls | Governance & Backing Store |
|---|---|---|---|
| `file.*` & `vfs.*` | 28 | `file.read`, `file.write`, `file.list`, `file.stat`, `file.mkdir`, `file.rm`, `vfs.snapshot`, `vfs.restore` | Shared /workspace VFS; mutating calls gated by JEVS. |
| `kirogit.*` | 20 | `kirogit.init`, `kirogit.branch`, `kirogit.commit`, `kirogit.diff`, `kirogit.pr.open`, `kirogit.pr.merge`, `kirogit.verify` | In-browser Merkle commit graph (`assets/kirogit.js`). |
| `crew.*` & `agent.*` | 22 | `crew.spawn`, `crew.dispatch`, `crew.pauseAll`, `crew.resumeAll`, `agent.kill`, `agent.skill.toggle` | 6-Agent Swarm Controller (`backend/swarm.js`). |
| `jevs.*` & `policy.*` | 16 | `jevs.requestApproval`, `jevs.decide`, `jevs.hardPause`, `policy.evaluate`, `policy.canonHash` | Non-bypassable Tool Gateway (`approval-binding.ts`). |
| `evidence.*` & `zkvm.*` | 15 | `evidence.mint`, `evidence.list`, `evidence.verifyChain`, `evidence.exportJsonl`, `zkvm.bindJournal` | WebCrypto SHA-256 Ledger (`backend/receipt.js`). |
| `sandbox.*` & `v86.*` | 18 | `sandbox.execJs`, `sandbox.stripTypes`, `v86.boot`, `v86.serialWrite`, `v86.syncVfs` | Null-origin iframe + v86 Alpine Linux WASM (`apps.html`). |
| `native.*` (DID/Wallet/Comms) | 20 | `did.create`, `did.sign`, `wallet.balance`, `wallet.transfer`, `email.send`, `whatsapp.send`, `mobile.notify` | Native Syscall Layer (`assets/native-capabilities.js`). |

---

## 10. .kiro/ Spec-Driven Development & Kiroween 2026 Integration

This repository was engineered from the ground up using Kiro's Spec-Driven Development workflow, with all specifications, steering rules, hooks, custom agents, and powers committed at `.kiro/`:

- **`.kiro/specs/`:**
  - `kiro-os-baseline/requirements.md` (3,028 B) — EARS-format functional & security acceptance criteria.
  - `kiro-os-baseline/design.md` (3,959 B) — Seven-plane architecture, RPC contracts, and state machines.
  - `kiro-os-baseline/tasks.md` (1,842 B) — Granular implementation checklist.
  - `kiroween-2026/spec.md` (2,965 B) — Kiroween 2026 Frankenstein & Kiro Crew integration specification.
- **`.kiro/steering/` (6 Always-Active & Domain Context Rules):**
  - `product.md` (2,383 B), `tech.md` (3,148 B), `agents.md` (2,349 B), `security.md` (1,063 B), `architecture.md` (820 B), `testing.md` (673 B).
- **`.kiro/hooks/` (4 Automated Governance & Evidence Hooks):**
  - `pre-tool-use-gatekeeper.md` (1,047 B) & `pre-tool-use-policy.md` (890 B) — Enforces human approval and blocks protected secret paths prior to execution.
  - `post-task-receipt.md` (1,303 B) & `post-task-evidence.md` (700 B) — Automatically seals completed tasks into the SHA-256 receipt chain.
- **`.kiro/agents/` (5 Specialized Agent Definitions):**
  - `architect.json`, `builder.json`, `crew.json`, `security.json`, `verification.json`.
- **`.kiro/powers/`:**
  - `evidence-review.md` (574 B) — Guided verification Power for auditing SHA-256 receipt chains and security gates.

---

## 11. Complete Full Repository Index & Manifest

Below is the complete, verified file-by-file inventory of the 255 entries (1,781,284 bytes) in `kiro-os`:

### 11.1 Root Entrypoints, Configs & Documentation (27 Files)

- `index.html` (11,512 B) — Master unified shell & top-bar launcher across all 26 sandboxes.
- `index-v1.6.html` (3,234 B) — Legacy v1.6 baseline launcher preserved for regression comparison.
- `README.md` (20,555 B+) — Master technical documentation, architecture, and repository index.
- `MANIFEST.md` (21,155 B) — Machine-verified capability and file manifest.
- `BUILD_REPORT.json` (1,349 B) — Automated build verification report.
- `ARCHITECTURE.md` (4,904 B) — Seven-plane system architecture overview.
- `CAPABILITY_MATRIX.md` (3,077 B) — Runtime capability boundaries across browser, worker, and host bridge.
- `EVIDENCE_MODEL.md` (1,774 B) — Cryptographic receipt & zkVM journal specification.
- `THREAT_MODEL.md` (2,683 B) — Adversarial threat model & trust boundaries.
- `SECURITY.md` (1,058 B) — Security disclosure & hardening policy.
- `BUSINESS_MODEL.md` (2,118 B) — Enterprise governance & verifiable agent execution model.
- `ROADMAP.md` (1,297 B) — Post-Kiroween v2.3+ milestones.
- `CHANGELOG.md` (1,079 B) — Version history from v1.0 through v2.2.
- `LICENSE` (11,358 B) — MIT Open Source License.
- `CODE_OF_CONDUCT.md` (481 B) & `CONTRIBUTING.md` (922 B) — Community & contribution standards.
- `package.json` (1,006 B), `pnpm-workspace.yaml` (40 B), `turbo.json` (411 B), `tsconfig.base.json` (492 B), `vitest.config.ts` (255 B), `playwright.config.ts` (374 B), `.env.example` (212 B), `.editorconfig` (188 B), `.gitignore` (148 B), `.nvmrc` (3 B), `.nojekyll` (0 B).

### 11.2 .kiro/ Specifications, Steering, Hooks, Agents & Powers (20 Files)

- `.kiro/specs/kiro-os-baseline/` — `requirements.md` (3,028 B), `design.md` (3,959 B), `tasks.md` (1,842 B).
- `.kiro/specs/kiroween-2026/` — `spec.md` (2,965 B).
- `.kiro/steering/` — `product.md` (2,383 B), `tech.md` (3,148 B), `agents.md` (2,349 B), `security.md` (1,063 B), `architecture.md` (820 B), `testing.md` (673 B).
- `.kiro/hooks/` — `post-task-receipt.md` (1,303 B), `pre-tool-use-gatekeeper.md` (1,047 B), `pre-tool-use-policy.md` (890 B), `post-task-evidence.md` (700 B).
- `.kiro/agents/` — `verification.json` (816 B), `crew.json` (441 B), `security.json` (440 B), `builder.json` (386 B), `architect.json` (359 B).
- `.kiro/powers/` — `evidence-review.md` (574 B).

### 11.3 Core Frontend Runtime, RPC Bus & Media Assets (`assets/` — 14 Files)

- `assets/rpc.js` (36,411 B) — 139-method JSON-RPC 2.0 router & VFS syscall dispatcher.
- `assets/core.js` (28,182 B) — Core OS kernel state, event bus, and workspace lifecycle manager.
- `assets/shell.js` (18,010 B) — Safe DOM shell renderer & window manager.
- `assets/kiro.css` (13,448 B) — Kiro Dark/Light design tokens & responsive layout system.
- `assets/model.js` (12,550 B) — Multi-model inference router (WebGPU, Ollama :11434, BYOK gateways).
- `assets/registry.json` (11,419 B) — Indexed registry of apps, agents, skills, and MCP servers.
- `assets/native-capabilities.js` (10,960 B) — Native DID, Wallet, Email, WhatsApp, and Mobile syscalls.
- `assets/kirogit.js` (9,923 B) — In-browser Git commit graph, Merkle tree, and PR engine.
- `assets/bridge.js` (6,742 B) — Hardened browser-to-ACP WebSocket client.
- `assets/boot.js` (3,343 B) — Boot diagnostics and capability detector.
- `assets/media/` — `issue-radar.webp` (43,960 B), `ide.webp` (12,962 B), `banner.webp` (7,744 B), `hero.webp` (6,750 B).

### 11.4 Sandboxed Applications & Standalone Distribution (`sandboxes/` & `dist/` — 20 Files)

- `dist/KIRO-OS-standalone.html` (319,979 B) — Production single-file zero-backend bundle.
- `sandboxes/KIRO-OS-standalone.html` (296,942 B) — Sandbox-embedded standalone distribution.
- `sandboxes/kiro-os.html` (124,534 B), `sandboxes/ide.html` (89,457 B), `sandboxes/crew.html` (49,237 B), `sandboxes/kirogit.html` (43,511 B), `sandboxes/kiro-boot.html` (27,025 B), `sandboxes/tahoe.html` (25,911 B), `sandboxes/dashboard.html` (22,941 B), `sandboxes/apps.html` (22,110 B), `sandboxes/cli.html` (14,978 B), `sandboxes/shipos.html` (14,612 B), `sandboxes/settings.html` (13,488 B), `sandboxes/native.html` (12,633 B), `sandboxes/browser.html` (12,383 B), `sandboxes/mobile.html` (12,155 B), `sandboxes/evidence.html` (9,455 B), `sandboxes/registry.html` (8,839 B), `sandboxes/knowledge.html` (8,815 B), `sandboxes/mcp.html` (6,994 B).

### 11.5 Backend Control Plane, Workers & Cryptographic Evidence (`backend/`, `workers/`, `evidence/` — 11 Files)

- `backend/receipt.js` (10,062 B) — SHA-256 hash-chain generator, verifier, and JSONL ledger writer.
- `backend/swarm.js` (8,126 B) — 6-agent Crew dispatcher with JEVS Gatekeeper pause hooks.
- `backend/server.js` (7,595 B) — Hardened HTTP + WebSocket server with strict Origin allowlists and Bearer auth.
- `backend/ws-shim.js` (6,260 B) — RFC-6455 WebSocket framing with EventEmitter `.on()` compatibility.
- `backend/actions-bridge.js` (3,713 B) — Persistent /actions and receipt storage bridge.
- `backend/package.json` (591 B) — Backend runtime manifest.
- `workers/runtime.js` (42,712 B) — Isolated Web Worker hosting the Node 20 VFS and 45 POSIX shims.
- `workers/inference.js` (5,412 B) — Off-main-thread WebGPU / local LLM inference worker.
- `evidence/receipts.jsonl` (2,910 B), `evidence/sample-receipt.json` (458 B), `evidence/README.md` (485 B).

### 11.6 TypeScript Monorepo Apps, Shared Contracts & Runtime Adapters (`apps/`, `packages/`, `runtimes/` — 71 Files)

- `apps/browser-client/` — `src/components/KiroCrewWorkspace.tsx` (64,642 B), `KiroCrewWorkspace.css` (2,313 B), `Terminal.tsx` (562 B), `CodeEditor.tsx` (345 B), `CapabilityBanner.tsx` (332 B), `ApprovalCenter.tsx` (219 B), `AgentConsole.tsx` (187 B), `ReceiptViewer.tsx` (180 B), `WorkspaceNavigator.tsx` (157 B), `src/lib/capability-guard.ts` (349 B), `acp-client.ts` (285 B), `event-stream.ts` (173 B), Next.js App Router pages (`page.tsx`, `layout.tsx`, `workspace/[id]/page.tsx`).
- `apps/control-plane/` — `src/receipts/receipt-generator.ts` (11,342 B), `src/policy/approval-binding.ts` (4,681 B), `src/security/guarded-runtime.ts` (4,310 B), `src/security/canonical-params.ts` (3,334 B), `src/policy/rules.ts` (1,781 B), `policy-engine.ts` (588 B), `src/events/hash-chain.ts` (467 B), `src/server.ts` (453 B), `src/config.ts` (425 B), `src/gateway/capability-negotiator.ts` (340 B), plus modular orchestrator, DB, and gateway adapters.
- `apps/harness-worker/` & `apps/landing/` — Worker & landing scaffolds.
- `packages/shared-contracts/` — `acp.ts` (2,916 B), `state-machines.ts` (2,576 B), `capabilities.ts` (2,236 B), `planes.ts` (2,214 B), `policy.ts` (1,843 B), `receipt.ts` (1,666 B), `contracts.test.ts` (1,590 B), `task-graph.ts` (1,450 B), `events.ts` (1,314 B), `index.ts` (224 B).
- `packages/` Domain Modules — `runtime-adapters` (1,011 B), `harness-gateway`, `agent-registry`, `approval-engine`, `tool-fabric`, `git-engine`, `model-router`, `evidence-ledger`, `policy-engine`, `orchestration`, `ui`.
- `runtimes/` — `browserpod/` (README.md, adapter.ts), `cloud-sandbox/` (README.md, adapter.stub.ts), `self-hosted/` (README.md, adapter.stub.ts).

### 11.7 Tooling, Security Tests, CI/CD, Database Migrations & Docs (`tools/`, `tests/`, `scripts/`, `demo/`, `db/`, `docs/`, `infrastructure/`, `.github/` — 70 Files)

- `tools/` — `make_registry.py` (10,636 B), `kiro-bridge.mjs` (5,688 B), `bundle.mjs` (2,418 B), `test/bridge.test.mjs` (2,582 B), `test/mock-acp.mjs` (1,020 B).
- `scripts/` — `kiro-os.js` (6,199 B), `assemble-final.sh` (5,519 B), `test-ws.js` (4,250 B), `verify-receipt.js` (1,740 B), `verify-arch.sh` (758 B), `make-skeleton.sh` (578 B), `bootstrap.sh` (295 B), `package.json` (169 B).
- `tests/` — `security/ARCH-007-false-test-report.test.ts` (5,809 B), `security/ARCH-004-approval-binding.test.ts` (3,454 B), `security/ARCH-010-approval-replay.test.ts` (3,133 B), `security/ARCH-003-unauthorized-shell.test.ts` (2,125 B), `red-before-green/ARCH-007.expected-red.md` (808 B), `arch/ARCH-matrix.spec.ts` (444 B), `e2e/golden-path.spec.ts` (256 B).
- `demo/` — `golden-path.md` (1,197 B), `fixtures/spec.e2e.md` (483 B), `scripts/run-demo.sh` (266 B), `fixtures/project/` (`test-fixture.mjs`, `README.md`, `package.json`).
- `db/` — `migrations/0001_init.sql` (4,903 B), `0004_approval_nonce.sql` (2,020 B), `0003_receipts.sql` (1,966 B), `0002_ledger.sql` (1,587 B), `seeds/dev.sql` (220 B).
- `docs/` — `security-gates.md` (3,757 B), `adr/0001–0005`, `diagrams/planes.mmd` & `state-machines.mmd`, `runbooks/incident-response.md` & `receipt-verification.md`.
- `infrastructure/` & `.github/` — `policies/approval.policy.json` (1,202 B), `egress.allowlist.json` (155 B), `docker/docker-compose.yml` (573 B), `Dockerfile.control-plane` (375 B), `terraform/README.md` (253 B), `workflows/arch-gates.yml` (695 B), `workflows/ci.yml` (398 B), issue & PR templates.

---

## 12. Quickstart, Verification Commands & Deployment

### Option A: Zero-Backend Instant Browser Launch (0 Seconds)

Open `dist/KIRO-OS-standalone.html` (or `index.html` via any static HTTP server) in Chrome, Edge, Brave, or Firefox:

```bash
npx serve . -p 3000
# Open http://127.0.0.1:3000 in your browser
```

### Option B: Full-Stack Control Plane + WebSocket Bridge + Receipt Verifier

```bash
# 1. Run build assembly, WebSocket integration test & SHA-256 receipt audit
bash scripts/assemble-final.sh
node scripts/test-security.js
node scripts/test-ws.js
node scripts/test-golden-path.js
node scripts/verify-receipt.js

# 2. Start the hardened control plane & WebSocket server
KIRO_BRIDGE_TOKEN="your-secret-token" node backend/server.js

# Query /boot-status (redacted public liveness vs. authenticated 7-plane diagnostics)
curl -s http://127.0.0.1:7778/boot-status
curl -s -H "Authorization: Bearer your-secret-token" http://127.0.0.1:7778/boot-status

# 3. (Optional) Attach local Kiro CLI via sanitized ACP bridge
node tools/kiro-bridge.mjs
```

---

## License

Released under the **MIT License** — built for Kiroween 2026 (`chithramathew/Kiro-OS--Agentic-Browser-Harness`).
