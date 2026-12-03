# KIRO OS — Agentic Browser Harness

**Kiroween 2026 · GIT COMMIT TO THE DARKNESS**

> One browser. Complete lifecycle. Isolated execution. Verifiable outcomes.

KIRO OS is the control plane for agentic work — a browser-native OS where agents plan, code, execute, test, review, and prove their outcomes, all in one tab.

---

## The problem

Developers stitching together proxies, CLIs, IDE plugins, and agent skills by hand face the same wall every time: **none of it can prove the others did their job.** Screenshots are staged. Test logs are hallucinated. Diffs break production.

There is no browser. There is no harness. There is no proof.

## The solution: three pillars

| Pillar | Mechanism |
|---|---|
| **Isolation** | Browser-native Node 20 runtime (VFS + 45 shims) · WebVM / Firecracker microVM per task |
| **Observability** | Verse Control Tower — live WebSocket agent telemetry, token bars, MCP call log |
| **Verification** | Problem-Solved Receipt — RISC Zero zkVM attestation + Zero-Trust Claim Ledger chain |

---

## Run it in 30 seconds

```bash
git clone https://github.com/chithramathew/Kiro-OS--Agentic-Browser-Harness
cd Kiro-OS--Agentic-Browser-Harness
npm install
npm start          # → http://127.0.0.1:3000
```

Open **http://127.0.0.1:3000** in Chrome 113+. No API key needed for the local path.

**Standalone single-file (build it yourself):**
```bash
node tools/bundle.mjs   # writes dist/KIRO-OS-standalone.html
open dist/KIRO-OS-standalone.html
```

**Attach a real Kiro agent via the bridge:**
```bash
KIRO_BRIDGE_TOKEN=secret npm run bridge
# Then open IDE or Crew → Kiro panel → Connect
```

---

## 4-step demo

### 1 · ShipOS intake
Paste a GitHub repo URL → task created with 50k-token budget → local `kirograph` recon runs (zero external API calls).

### 2 · Swarm (6 agents, parallel)
| Agent | Job |
|---|---|
| ReconAgent | Builds knowledge graph, writes `/workspace/.kiro/recon.md` |
| CodeAgent | Rewrites README, rebuilds UI with `ui-ux-pro-max-skill` |
| SecurityAgent | OWASP/NIST/MITRE scan via `UnitOneAI/SecuritySkills` |
| VerifierAgent | Playwright test suite + screenshot in harness |
| Gatekeeper | Pauses on high-risk CVE — requires human approval |
| ReceiptAgent | Seals the Problem-Solved Receipt |

### 3 · JEVS Gatekeeper pause
Every destructive or publish action pauses here. Click **Approve** to continue; **Reject** to quarantine. The decision is signed into the receipt.

### 4 · Problem-Solved Receipt
Five verifiable checks:
- Chain hash integrity (SHA-256 linked ledger)
- zkVM seal (RISC Zero stub → Bonsai in production)
- Test output hash matches
- Screenshot hash matches
- Gatekeeper approved

Click **Export Bundle** to download the full evidence JSON.

---

## 7-layer architecture

| Layer | Analogy | Key repos reused |
|---|---|---|
| Core Runtime | Kernel | `Quorinex/Kiro-Go`, `TsinHzl/kiro2cc-proxy` |
| CLI / Terminal | Shell | `prabhugr/kiro-cli-history`, `haczen/ai-dialog-manage` |
| IDE Integration | Desktop | `formulahendry/vscode-acp`, `DiscreteTom/kiro-metrics-exporter` |
| Orchestration | Process Manager | `requix/kiro-team`, `manoj-maharana/kiro-a2a-bridge` |
| Skills | App Library | `sickn33/agentic-awesome-skills`, `mikeartee/kiro-steering-docs` |
| Admin / Security | System Utils | `wangdabaoqq/LinJun`, `UnitOneAI/SecuritySkills` |
| Verticals | App Store | `Graphify-Labs/graphify`, `arjun988/blender-skills` |

---

## What runs in the browser

| Section | File | Description |
|---|---|---|
| ShipOS | `sandboxes/shipos.html` | Intake, swarm, JEVS Gatekeeper, receipt |
| Sessions | `sandboxes/dashboard.html` | Sessions, token bars, streaming chat, cron, cost |
| IDE | `sandboxes/ide.html` | VFS file tree, editor, run |
| CLI | `sandboxes/cli.html` | `kirosh` — 45 shims, npm, `rpc <method>` |
| Browser | `sandboxes/browser.html` | Local corpus, web suite, egress probe |
| Mobile | `sandboxes/mobile.html` | Phone harness, 12 apps |
| Crew | `sandboxes/crew.html` | 6-agent personalities, spawn/pause/kill, skills |
| Evidence | `sandboxes/evidence.html` | Hash chain, verify, policy, approvals |
| Apps | `sandboxes/apps.html` | Deploy apps → live URL (static / Node / WebGPU / WebVM) |
| Registry | `sandboxes/registry.html` | npm cache, 19 bundled packages |
| Knowledge | `sandboxes/knowledge.html` | RAG corpora, RAGAS scoring |
| MCP | `sandboxes/mcp.html` | 14 servers, connect/disconnect, tool calls |
| Settings | `sandboxes/settings.html` | Model picker, WebGPU download, keys, budget |

---

## Models

| Model | Size | Needs |
|---|---|---|
| **WebGPU Local (1.5B)** — `Qwen2.5-Coder-1.5B-Instruct` q4 | ~900 MB | Chrome 113+, WebGPU |
| Local Stub | 0 MB | any browser |
| GLM-5 (Z.ai) | hosted | API key |
| Qwen2.5 72B (Alibaba) | hosted | API key |

Nothing downloads until you press **Download** in the model bar. After the first fetch the weights stay in browser cache.

---

## JSON-RPC surface

139 methods over `assets/rpc.js`. Groups: `system`, `personality`, `model`, `session`, `agent`, `skill`, `file`, `runtime`, `cron`, `cost`, `node`, `gateway`, `evidence`, `policy`, `mcp`, `kb`, `catalog`, `kiro`, `bridge`.

```bash
# From the CLI sandbox:
rpc system.health
rpc model.list
rpc evidence.list
```

---

## kiro-bridge (real Kiro, 1.6.0+)

```bash
KIRO_BRIDGE_TOKEN=secret node tools/kiro-bridge.mjs
```

Bridges the IDE, CLI, and Crew sandboxes to a real `kiro-cli acp` process on your machine. Token required, loopback only, Origin checked. Every connect and tool-use decision is written to the evidence chain.

---

## Kiroween 2026 — Devpost checklist

- [x] Public GitHub repo
- [x] Root `LICENSE` (MIT)
- [x] Root `.kiro/` directory (steering, specs, hooks)
- [x] 6-agent Crew — eligible for **Best Kiro Crew App** bonus ($1,000)
- [ ] Demo video — public YouTube under 3 min
- [ ] Devpost submission before **Dec 4 2026 · 2:00 PM PT**

---

## Honest limits

- WebGPU inference is untested without a physical GPU. The loader, progress bars, and fallback path are wired.
- The zkVM seal is an off-chain stub. Production replaces it with a RISC Zero Bonsai `prove()` call — the verification interface is identical.
- WebVM apps boot Alpine Linux 3.19 via v86 WASM emulator (x86 → WASM, runs in-browser). Images load from CDN on first use (~30 MB). Requires network on first boot; cached after.
- `http.createServer` and `child_process` throw inside the browser runtime (by design).

---

*Build: `kiro-os-mvp/1.7.0 (2026-12-04)`*
