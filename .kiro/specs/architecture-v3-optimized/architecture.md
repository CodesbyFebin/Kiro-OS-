# KIRO OS v3.0 — Architecture (KIRO-native, optimized)

> Status: **SPEC** · Last updated: 2026-12-04 · Supersedes: `.kiro/specs/kiroween-2026/spec.md` (v2.0)

## 1. Vision

KIRO OS v3.0 is the KIRO-native product experience: open the terminal, boot KIRO OS,
and enter its own workspace. The browser becomes an operating environment for AI
agents — one workspace, multiple agents, isolated execution, verifiable outcomes.

**Tagline:** Build. Delegate. Execute. Verify.

## 2. KIRO-native identity

All v2.0-era terminology is replaced with KIRO OS-native names in v3.0:

| v2.0 terminology        | v3.0 KIRO OS identity |
| ----------------------- | --------------------- |
| Verse Control Tower     | KIRO OS Workspace     |
| ShipOS                  | Kiro Launchpad        |
| Swarm                   | KIRO Crew             |
| JEVS Gatekeeper         | Kiro Gate             |
| Problem-Solved Receipt  | Kiro Receipt          |
| Sandbox Manager         | Kiro Runtime          |
| MCP Panel               | Kiro Connect          |
| CLI Sandbox             | Kiro Terminal         |
| Evidence Ledger         | Kiro Evidence         |

The rename is **UI text + alias files** (backward-compatible). Existing file paths
(`sandboxes/shipos.html`, `backend/swarm.js`, RPC method names like `swarm.*` and
`gatekeeper.*`) are preserved so v2.0 integrations keep working. New v3.0 alias
files (`sandboxes/launchpad.html`, `sandboxes/gate.html`, `sandboxes/runtime.html`,
`sandboxes/connect.html`, `sandboxes/terminal.html`) redirect to the underlying
v2.0 surfaces.

## 3. Seven-plane architecture (preserved from v1.0)

```
                    KIRO OS
             BROWSER OPERATING SURFACE
                         |
       ┌─────────────────┼─────────────────┐
       |                 |                 |
   KIRO Crew        WebVM Center        Kiro Git
       |                 |                 |
       └─────────────────┼─────────────────┘
                         |
                 KIRO CLI CONSOLE
                         |
                  TYPED API CLIENT
                         |
                KIRO OS CONTROL PLANE
                         |
   ┌─────────────────────┼──────────────────────┐
   |                     |                      |
ACP Gateway         Orchestrator           Identity/Auth
   |                     |                      |
   └─────────────────────┼──────────────────────┘
                         |
                    TOOL GATEWAY
                         |
             POLICY + APPROVAL ENGINE
                         |
                   RUNTIME BRIDGE
                         |
        ┌────────────────┼────────────────┐
        |                |                |
    BrowserPod       AlmostNode          v86
        |                |                |
        └────────────────┼────────────────┘
                         |
                TRUST & PERSISTENCE
                         |
        PostgreSQL + Event Ledger + Receipts
```

See `docs/adr/0001-seven-plane-architecture.md` for the original ADR.

## 4. Boot sequence (v3.0 — real readiness probes)

The v2.0 boot screen ran a 50-second scripted animation. v3.0 replaces it with
**real readiness probes**: each service row goes `PENDING → PROBING → READY/FAILED`
by actually hitting a live endpoint.

```
$ kiro-os boot

KIRO OS Launcher
  [READY]   KIRO OS Core — v3.0.0 · 2ms
  [READY]   KIRO OS Worker — v3.0.0 · 1ms
  [READY]   KIRO OS Event Stream — v3.0.0 · 1ms
  [READY]   Kiro Runtime — 19 surfaces
  [READY]   Kiro Evidence — 0 receipts
  [READY]   Kiro Receipt — chain valid (0)
  [READY]   KIRO Crew — 6 agents
  [READY]   Kiro Workspace — served

✓ KIRO OS booted (PID 1668) — all services ready
  Boot screen:  http://127.0.0.1:7778/sandboxes/kiro-boot.html
  Workspace:    http://127.0.0.1:7778/sandboxes/KIRO-OS-standalone.html
  Shell:        http://127.0.0.1:7778/index.html
  Kiro Receipt: http://127.0.0.1:7778/receipts

Entering KIRO OS...
```

The boot HTML (`sandboxes/kiro-boot.html`) runs the same probes in the browser and
only enables the "Enter KIRO OS Workspace" button when all probes resolve. Boot
completes in ~2-4 seconds.

## 5. Workspace handoff

When the boot probes pass, the user presses any key (or clicks **Enter KIRO OS
Workspace →**) and the browser navigates to `KIRO-OS-standalone.html` — the full
KIRO OS Workspace. The handoff is a real `window.location.href` navigation, not a
simulated transition.

If the standalone file is missing, an honest notice is shown: *"KIRO-OS-standalone.html
was not found next to this file — put both in the same folder to launch the workspace."*

## 6. Project-owned command

v3.0 uses `kiro-os` as the project-owned command (`package.json` `"bin"`), NOT
`kiro-cli` (which belongs to the installed Kiro tooling). KIRO OS boots
independently and optionally connects to the official Kiro CLI through ACP.

| Command             | What it does                                                      |
| ------------------- | ---------------------------------------------------------------- |
| `kiro-os boot [--fg]` | Start backend, wait for /health, run readiness probes, print URLs. |
| `kiro-os status`    | Show PID, URL, uptime, KIRO Crew / Kiro Receipt / Kiro Runtime.  |
| `kiro-os stop`      | SIGTERM the running server.                                      |
| `kiro-os doctor`    | Real diagnostics: files, syntax, receipt chain, arch gate, /health. |

## 7. Integration with real services (v3.0 — Phase 1)

v3.0 connects the workspace to the real API, KIRO Crew, runtime, and evidence
services through the existing 139-method JSON-RPC bus. The `/health` endpoint
reports the actual state of every service; the boot probes hit it for real.

The deeper integration milestones (M2–M13 in the implementation roadmap) —
real Kiro CLI ACP, real BrowserPod, real Git, real MCP handshakes, independent
verifier — are tracked separately in `implementation-roadmap.md` with `SPEC` /
`STUB` / `IMPLEMENTED` / `VERIFIED` / `BLOCKED` status per the engineering
constitution.

## 8. Backward compatibility

- All v2.0 file paths are preserved (`sandboxes/shipos.html`, `backend/swarm.js`).
- All v2.0 RPC method names are preserved (`swarm.*`, `gatekeeper.*`, `receipt.*`).
- The v2.0 master shell (`index.html`) is updated in place to use KIRO-native
  names in the top-bar launcher, but the iframe `src` paths still point to the
  v2.0 sandbox files.
- The v1.6 desktop is preserved at `index-v1.6.html`.
