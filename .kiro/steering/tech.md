# Tech — KIRO OS

## Stack

| Layer | Technology |
|---|---|
| Browser runtime | Browser-native Node 20 — VirtualFS + 45 shimmed modules |
| Local inference | Qwen2.5-Coder 1.5B (q4) via WebGPU compute shaders |
| Agent bridge | kiro-bridge.mjs — ACP over loopback WebSocket |
| Swarm | KiroSwarmEngine (Node EventEmitter) — 4-stage pipeline |
| Verification | generateProblemSolvedReceipt — FNV-32 chain + zkVM stub |
| API surface | Express + ws — 139 JSON-RPC methods, /api REST |
| Sandboxes | 13 iframe sections, each self-contained |
| App hosting | Blob URL (static/node) + Firecracker bridge (webvm) |

## Rules for agents

- Read the VFS before writing to it.
- Never claim a command passed without its output.
- Cite file paths as /workspace/...
- Every MCP call appears in the evidence chain before it fires.
- The JEVS Gatekeeper is the only path to publish. No bypass.

## Model behaviour

- WebGPU path: nothing downloads until the user presses Download.
- On GPU absence or CDN block, fall back to Local Stub — labelled in every reply.
- Hosted models (GLM-5, Qwen2.5) need keys in Settings — never stored in code.

## Security

- kiro-bridge: loopback only, token required, Origin checked.
- MCP servers: OAuth 2.1 short-lived tokens in production.
- Agent inputs sanitised before shell interpolation.
- Approval required for: npm install, net:egress, fs:delete, publish.
