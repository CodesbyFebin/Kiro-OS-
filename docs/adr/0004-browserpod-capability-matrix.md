# ADR-0004: BrowserPod as proposed browser runtime

**Status:** Accepted for investigation, not implementation. **Date:** 2026-12-03.

## Decision
BrowserPod is the proposed MVP runtime because its public docs describe browser-local WebAssembly execution and a developer toolchain. Do not present it as unrestricted Linux or a generic remote VM. Use exact SDK/version probes and keep unknown PTY/signal/concurrency behavior unknown.

## Consequences
Browser-specific hosting requirements and origin-scoped IndexedDB persistence must be included in product design. BrowserPod Edge adds network capabilities and a service dependency; this must be disclosed and allowlisted.

## Sources reviewed
- https://browserpod.io/docs/overview
- https://browserpod.io/docs/understanding-browserpod/filesystem
- https://browserpod.io/docs/reference/BrowserPod
