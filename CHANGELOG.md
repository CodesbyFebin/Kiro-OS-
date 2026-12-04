# Changelog

## 1.6.0 — 2026-12-04
- `tools/kiro-bridge.mjs`: local gateway, one ACP agent process per sandbox (ide, cli, crew).
- `assets/bridge.js` + `bridge.*` RPC (connect, prompt, status, disconnect); permission requests rejected by default; evidence-logged.
- Kiro agent panel in the IDE and Crew sandboxes; `kiro bridge` / `kiro ask` in kirosh.
- Tests: `tools/test/bridge.test.mjs` with a mock ACP agent. RPC surface 135 -> 139.

## 1.5.0 — 2026-12-04
- Added `catalog.*` RPC (list, kinds, search, install): plugins `agent-sdk-dev` and `security-guidance`, tool Windsurf, TikTok avatar recipe, alongside skills, MCP servers, knowledge sets and models.
- Added `kiro.*` RPC (steering.list, spec.create/list/task, hooks.list, crew.status) and Kiro-style workspace folders (`.kiro/steering`, `.kiro/hooks`, `.kiro/specs`).
- `kirosh`: new `kiro` and `catalog` commands.
- Fixed `tools/bundle.mjs` failing when the project path contains a space (URL-encoded path).
- RPC surface: 125 -> 135 methods.
- Not changed: WebGPU inference remains untested on real GPU hardware.
