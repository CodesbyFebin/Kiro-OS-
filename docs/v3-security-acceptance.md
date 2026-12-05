# v3.0.0 hardening acceptance

**Status: unmerged draft release candidate.** All check outcomes must be tied to a specific commit; a green historical commit does not prove the current head.

## Required
1. SHA-256 repository checkout using a compatible `actions/checkout` version.
2. Node 22 frozen pnpm install, audit, TypeScript checks, Vitest, production build.
3. Security acceptance including unauthorized operations, CORS, path traversal and symlink escape, WebSocket throttling, request limits, and receipt corruption.
4. Browser walkthrough on both a static GitHub Pages project subpath and an authenticated local backend.
5. Verify no secrets or runtime ledgers are bundled in `_site`; the Pages builder must reject symlinks.
6. Review factual capability claims in README, marketing, llms and the user interface.
7. Verify the original Kiroween repository and demo remain unchanged.

A SHA-256 receipt chain validates consistency; trusted external checkpoints or signatures are needed to defend against wholesale rewriting. A scripted `file.write` proposal is not proof that a real host file was modified. Release publishing and Pages configuration require separate explicit approval.
