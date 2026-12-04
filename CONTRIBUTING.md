# Contributing

1. Open an issue describing the plane, contract, threat, and acceptance test affected.
2. Keep ownership boundaries in `ARCHITECTURE.md` and `packages/shared-contracts/src/planes.ts` aligned.
3. Add or update a named test before changing a gate status.
4. Never turn a stub into a permissive fallback. Unsupported capability means unavailable.
5. Never log credentials, raw secret values, model prompts containing secrets, or authorization headers.
6. Keep schema migrations forward-only and test against a clean PostgreSQL 16 database.
7. Update `MANIFEST.md`, `CHANGELOG.md`, and the relevant ADR when status or ownership changes.
8. No claim of production readiness, isolation strength, or cryptographic attestation without independent evidence.

Run `pnpm typecheck` and `pnpm test` before submitting. CI results are the source of truth for code checks; local success does not replace security review.
