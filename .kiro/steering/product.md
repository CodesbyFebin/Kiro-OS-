# Steering — Product

KIRO OS is the operating system the browser should have been: one shared harness that
runs the whole agentic lifecycle — plan, IDE, CLI, browser, mobile, crew, evidence,
runtime and models — without a server, without an install, and without an API key for
the local path.

## v2.0 product shape

The v2.0 release unifies every entrypoint from the 1.x archive into a single shell
with a top-bar launcher. A visitor lands on `index.html`, picks a surface from the
launcher, and the harness switches live between:

1. **Harness Workspace** — the original 11-sandbox agentic desktop (Sessions, IDE,
   CLI, Browser, Mobile, Crew, Evidence, Registry, Knowledge, MCP, Settings).
2. **ShipOS + JEVS Gatekeeper** — the Verse Control Tower that orchestrates the
   6-agent swarm and pauses for human judgement on irreversible actions.
3. **KiroGit** — the in-browser commit graph and hash-chained evidence log.
4. **WebVM Linux (v86)** — a booted Alpine Linux WASM kernel for native-style
   shell work inside the page.
5. **SHA-256 Ledger** — the problem-solved receipt chain, verifiable offline.
6. **Tahoe 64-App Desktop** — the showcase desktop with 64 launchable apps.
7. **Boot Replay** — the 50-second allocation sequence as a standalone demo.

## Non-negotiables

* **One origin.** Every surface must work from `http://localhost:8000` or
  `file://` (standalone). No required backend for the demo path; the unified
  Express server is optional and only adds `/actions` persistence + WebSocket fan-out.
* **Honest limits.** If a subsystem cannot really do something (no real v86
  network egress, no real WhatsApp send), the UI says so. The receipt chain only
  records what actually happened.
* **Receipts over claims.** Every agent turn, every approval, every tool call
  either produces a SHA-256 receipt or it didn't happen.
* **Composable.** The 139-method JSON-RPC bus is the only contract between
  surfaces. New surfaces add RPC methods; they do not invent new transports.

## Submission framing (KIROWEEN 2026)

The story is "from chaotic agents to verified outcomes": the same harness that lets
an agent spawn, plan, and execute also forces it to stop, produce evidence, and
accept a human's gatekeeper pause before anything irreversible happens. The
problem-solved receipt is the artifact a judge can verify offline after the demo.
