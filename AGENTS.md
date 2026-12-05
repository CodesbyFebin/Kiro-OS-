# Agent instructions — KIRO OS development fork

Work only in `CodesbyFebin/Kiro-OS-`. The original Kiroween submission is locked and must not receive commits, README edits, Pages updates or release changes.

Require real evidence for tests. Distinguish scripted fixture proposals from host execution, and hash-chain integrity from cryptographic authenticity. Never store credentials in code, logs, screenshots or receipts. Reject ambiguous approval bindings and workspace traversal. Do not deploy, merge to main, publish tags or alter repository settings without review and explicit authorization.

Required quality commands: `pnpm install --frozen-lockfile`, `pnpm audit --audit-level=high`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `node scripts/test-security.js`, `node scripts/test-v3-hardening.js`, `node scripts/test-ws.js`, `node scripts/test-golden-path.js`, `node scripts/verify-receipt.js`, `bash scripts/verify-arch.sh`, `node scripts/build-pages.mjs`.
