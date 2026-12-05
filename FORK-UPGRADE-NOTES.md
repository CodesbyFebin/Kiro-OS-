# KIRO OS v3 hardening branch — release candidate

This branch targets **CodesbyFebin/Kiro-OS-** only. It must never be merged or cherry-picked into the locked parent `chithramathew/Kiro-OS--Agentic-Browser-Harness` during Kiroween judging.

## Changes committed through GitHub
- Browser iframe postMessage source and null-origin checks
- Explicit relative boot-status URL; preview telemetry separated from live readiness
- Rate limiting, request body size enforcement, WebSocket client cap, and canonical path confinement in the Node server
- Fail-closed malformed receipt parsing, atomic ledger writes, cryptographic nonces and sequential receipt validation
- PR #2 compatibility fixes on the same branch
- CI, CodeQL, allowlisted GitHub Pages distribution, manual-only release checks and fork-specific metadata

## Not yet verified
- Full pnpm frozen install, audit, typecheck, Vitest, Next.js production build
- Playwright browser acceptance, accessibility, cross-device previews
- Threat-model validation and independent penetration tests
- True production ACP, live Kiro CLI, isolated host execution, PostgreSQL ledger, persistent session storage
- Official v3 binary branding assets from the local ZIP (not transferred through the connector)

## Required quality gates
```bash
corepack enable
pnpm install --frozen-lockfile
pnpm audit --audit-level=high
pnpm typecheck
pnpm test
pnpm build
node scripts/test-security.js
node scripts/test-v3-hardening.js
node scripts/test-ws.js
node tools/test/bridge.test.mjs
node scripts/test-golden-path.js
node scripts/verify-receipt.js
bash scripts/verify-arch.sh
node scripts/build-pages.mjs
```

Review CI and all changes. Do not merge or publish until full checks pass and limitations are accepted. This branch is a release candidate rather than a certified production platform.
