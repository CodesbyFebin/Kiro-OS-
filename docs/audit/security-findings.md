# KIRO OS Security Findings & Remediation Status

| ID | Severity | Finding | Status | Verification |
|---|---|---|---|---|
| SEC-001 | P0 | Optional backend auth when `KIRO_BRIDGE_TOKEN` unset | VERIFIED | `node scripts/test-security.js` (401 fail-closed) |
| SEC-002 | P0 | Unauthenticated `POST /actions` | VERIFIED | `node scripts/test-security.js` (401 without Bearer) |
| SEC-003 | P0 | Unauthenticated `GET /receipts` & `/receipts/export` | VERIFIED | `node scripts/test-security.js` (401 without Bearer) |
| SEC-004 | P0 | Static root exposed `BUILD_REPORT.json`, `package.json`, `backend/` | VERIFIED | `node scripts/test-security.js` (403 on all private paths) |
| SEC-005 | P0 | Hostile HTTP/WS Origin | VERIFIED | `node scripts/test-security.js` + `node scripts/test-ws.js` (403) |
| SEC-006 | P0 | Companion inherited host env & logged token | IMPLEMENTED | `tools/kiro-bridge.mjs` sanitized `safeEnv` + redacted token |
| SEC-007 | P0 | Premature receipt before sandbox completion | IMPLEMENTED | `KiroCrewWorkspace.tsx` removed immediate post-launch `mintReceipt` |
| SEC-008 | P0 | Cross-origin execution & real BrowserPod/AlmostNode isolation | BLOCKED | Requires external BrowserPod SDK / separate origin deployment |
