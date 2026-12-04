# ADR-0002: ACP protocol is separate from transport

**Status:** Accepted for baseline. **Date:** 2026-12-03.

## Context
ACP is a JSON-RPC-based agent/client protocol. Kiro CLI documents stdin/stdout communication. Current ACP v2 documentation describes stdio as the primary transport and a remote transport as separate work.

## Decision
Pin ACP protocol version and schema per adapter. Keep transport as Kiro OS connection metadata. Implement stdio first for the CLI path. Do not claim WebSocket, SSE, or Worker support is core ACP.

## Consequences
Capability parsing is protocol-version-specific. Raw initialize data is retained. Unsupported capabilities are unavailable, not silently emulated.

## References
- https://github.com/agentclientprotocol/agent-client-protocol/blob/main/docs/protocol/v2/initialization.mdx
- https://github.com/agentclientprotocol/agent-client-protocol/blob/main/docs/protocol/v2/migration.mdx
- https://kiro.dev/docs/cli/acp/
