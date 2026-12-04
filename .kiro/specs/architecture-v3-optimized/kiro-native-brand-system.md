# KIRO OS v3.0 — KIRO-native brand system

> Status: **IMPLEMENTED** (UI text + alias files; backward-compatible)

## 1. Brand identity

**Product name:** KIRO OS
**Version:** v3.0
**Tagline:** Build. Delegate. Execute. Verify.
**Voice:** Technical, honest, no hype. If something is simulated, the UI says so.

## 2. Module names (v3.0 KIRO-native)

| v2.0 terminology        | v3.0 KIRO OS identity | File (alias → underlying)         |
| ----------------------- | --------------------- | --------------------------------- |
| Verse Control Tower     | KIRO OS Workspace     | `KIRO-OS-standalone.html`         |
| ShipOS                  | Kiro Launchpad        | `launchpad.html` → `shipos.html`  |
| Swarm                   | KIRO Crew             | `crew.html`                       |
| JEVS Gatekeeper         | Kiro Gate             | `gate.html` → `shipos.html#gate`  |
| Problem-Solved Receipt  | Kiro Receipt          | (capability in `receipt.js`)      |
| Sandbox Manager         | Kiro Runtime          | `runtime.html` → `apps.html`      |
| MCP Panel               | Kiro Connect          | `connect.html` → `mcp.html`       |
| CLI Sandbox             | Kiro Terminal         | `terminal.html` → `cli.html`      |
| Evidence Ledger         | Kiro Evidence         | `evidence.html`                   |

## 3. Backward compatibility

The rename is **UI text + alias files only**. The following are unchanged:

- **File paths:** `sandboxes/shipos.html`, `backend/swarm.js`, `backend/receipt.js`,
  `backend/actions-bridge.js`, etc.
- **RPC method names:** `swarm.*`, `gatekeeper.*` (events), `receipt.*`, `kirogit.*`,
  `did.*`, `wallet.*`, `email.*`, `whatsapp.*`, `mobile.*`.
- **CLI command:** `kiro-os` (project-owned), not `kiro-cli`.
- **Endpoints:** `/health`, `/receipts`, `/receipts/verify`, `/receipts/export`,
  `/actions`, `/ws`.

The v2.0 master shell (`index.html`) is updated in place: the top-bar launcher
buttons now display KIRO-native names, but the iframe `src` paths still point to
the v2.0 sandbox files (plus the new alias files where they exist).

## 4. Typography and colour

Preserved from v2.0:
- **Headings:** IBM Plex Sans
- **Mono:** IBM Plex Mono
- **Background:** `#06030c` (boot) / `#0a0e1a` (shell)
- **Accent gradient:** `#0a82ff` → `#7c3aed` → `#e879f9`
- **Status colours:** green `#77e0a6` (READY), amber `#ffcf6b` (PAUSED/warn),
  red `#ff6f9d` (FAILED)

## 5. Where the brand appears

| Surface              | v3.0 KIRO-native text                                                      |
| -------------------- | -------------------------------------------------------------------------- |
| `index.html` top-bar | "Kiro Workspace", "Kiro Launchpad", "KIRO Crew", "KiroGit", "WebVM Linux", "Kiro Evidence", "Tahoe Desktop", "Native Syscalls", "Boot Replay" |
| `index.html` footer  | "KIRO OS v3.0", "KIRO Crew + Kiro Gate", "Kiro Receipt (SHA-256 chain)"    |
| `kiro-os boot` CLI   | "KIRO OS Launcher", "[READY] KIRO OS Core", "Entering KIRO OS..."          |
| `kiro-os status` CLI | "KIRO Crew", "Kiro Receipt", "Kiro Runtime"                                |
| `kiro-os doctor` CLI | "Kiro Receipt chain integrity", "KIRO OS services"                         |
| `kiro-boot.html`     | "Booting KIRO OS", "KIRO OS Core/Worker/Event Stream", "Kiro Runtime/Evidence/Receipt", "KIRO Crew", "Kiro Workspace", "Enter KIRO OS Workspace →" |
| `shipos.html`        | "Kiro Launchpad", "KIRO OS Workspace", "Kiro Gate", "KIRO Crew (6 Agents)" |
| `ide.html`           | "Kiro Gate · PreToolUse", "Kiro Gate APPROVED/DENIED"                       |
| `kirogit.html`       | "Kiro Gate · MERGE", "AWAITING_GATE_APPROVAL"                              |

## 6. What does NOT change

- The product URL (`github.com/chithramathew/Kiro-OS--Agentic-Browser-Harness`).
- The license (MIT).
- The JSON-RPC bus (139 methods).
- The receipt chain format (`{ seq, ts, agent, capability, params, outcome, nonce, claim, prevHash, hash }`).
- The SHA-256 pure-JS implementation in `backend/receipt.js`.
