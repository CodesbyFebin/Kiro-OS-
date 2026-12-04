# KIRO OS

**Approve an agent-proposed action. Verify the decision record.**

KIRO OS brings a browser workspace, a human approval gate, and a SHA-256 decision ledger into one project. It is designed for developers reviewing what an agent proposes to do.

## Kiroween 2026 — Frankenstein

Start with the [judge walkthrough](demo/golden-path.md). From a clean checkout with Node.js 22 or newer, run:

```sh
npm run test:golden
```

The test uses scripted proposals and a temporary local ledger. It exercises an authenticated backend, a real approval pause, rejection of missing or mismatched approval bindings, and independent detection of an edited receipt. The browser view demonstrates the same concept with a separate local fixture.

## Project scope

- **Browser workspace** — open the root `index.html` via a local static server. Use Kiro Gate for the focused walkthrough.
- **Approval binding** — approve or reject an exact pending invocation using its ID and parameter digest.
- **Decision ledger** — verify the SHA-256 chain with `npm run verify`. This verifies integrity against recorded hashes. A trusted checkpoint is required for authenticity against a party able to rewrite the whole ledger.
- **Kiro project materials** — [spec](.kiro/specs/kiroween-2026/spec.md), [steering](.kiro/steering), [hook design notes](.kiro/hooks). Consult the [architecture overview](docs/architecture-overview.md) for broader design scope.

The tested proposal named `file.write` is a fixture that records an approval decision. Real host writes, external model runs, scans and zkVM proofs are outside the verified demo scope.

[MIT license](LICENSE)
