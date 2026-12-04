# Capability Matrix — BrowserPod and Harness

**Evidence review date:** 2026-12-03. **Status:** documentation review only; no runtime probe was executed from this repository.

## BrowserPod public documentation

The current BrowserPod overview describes a microVM running in the browser on a Linux-like kernel compiled to WebAssembly. It documents Node.js, Rust and C++, Python in preview, npm/pnpm/git/bash, an in-browser virtual filesystem, browser `fetch()` networking subject to CORS, and BrowserPod Edge for allowed-domain TCP and inbound Portals.

| Capability | Documented status | Evidence / limitation |
|---|---|---|
| Execution location | User's browser/device | Not a remote cloud VM |
| Kernel | Linux-like kernel in WebAssembly | Do not describe as unrestricted Linux |
| Node.js | Documented | Current overview specifies Node.js 22 |
| Rust / C++ | Documented | Toolchain/build support can still vary by workload |
| Python | Preview | Not production-stable based on current overview |
| npm / pnpm / git / bash | Documented | Exact package/native binary compatibility must be probed |
| Filesystem | Virtual POSIX-style filesystem | IndexedDB persistence is documented; origin-scoped |
| Browser network | HTTP(S)/WebSocket via browser fetch | CORS constrained |
| TCP / inbound Portals | BrowserPod Edge | Edge key/service required; allowlisted domains |
| PTY behavior | Unknown here | Must be tested against exact SDK version |
| Signal semantics | Unknown here | Must be tested |
| Concurrent mount limit | Unknown here | Must be tested |
| Single-tab storage lock semantics | Not asserted by this baseline | Do not assume without source and probe |
| GPU / native kernel modules | Not supported / not assumed | Validate workload requirements individually |
| Headless long-running server workload | Not an MVP capability | Browser tab lifecycle and product docs constrain deployment assumptions |

Official sources reviewed 2026-12-03:
- https://browserpod.io/docs/overview
- https://browserpod.io/docs/understanding-browserpod/filesystem
- https://browserpod.io/docs/reference/BrowserPod

## ACP and transport

ACP capability negotiation occurs through `initialize`. Core ACP v2 documentation currently describes stdio as the primary transport and discusses remote transport separately. Kiro CLI ACP documentation specifies stdin/stdout JSON-RPC 2.0. Therefore WebSocket, SSE, and Worker channels in this repo are adapter targets, not universal ACP guarantees. The actual protocol version and field schema must be pinned and validated against the selected harness before implementation.

Sources:
- https://github.com/agentclientprotocol/agent-client-protocol/blob/main/docs/protocol/v2/initialization.mdx
- https://github.com/agentclientprotocol/agent-client-protocol/blob/main/docs/protocol/v2/migration.mdx
- https://kiro.dev/docs/cli/acp/

## Rule

No consumer may infer support from a static product name. The runtime adapter must probe and publish the actual capability snapshot for its selected version. Unknown means unavailable until verified.
