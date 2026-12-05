## Summary

## Scope and capability honesty
- [ ] This PR changes only CodesbyFebin/Kiro-OS-, not the locked Kiroween parent
- [ ] Preview/demo-only features remain explicitly labeled
- [ ] Changes match current verified behavior (no invented tests)

## Verification
- [ ] `pnpm install --frozen-lockfile`
- [ ] `pnpm typecheck && pnpm test && pnpm build`
- [ ] `node scripts/test-security.js && node scripts/test-v3-hardening.js`
- [ ] `node scripts/test-ws.js && node scripts/test-golden-path.js`
- [ ] Browser acceptance and security regression review

## Risks / rollback

## Evidence / screenshots
