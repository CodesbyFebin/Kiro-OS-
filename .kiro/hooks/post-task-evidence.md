# Hook — Post Task Evidence

1. Collect execution events, process exit status, output artifacts, git diff/commit reference, and approval references.
2. Do not accept agent summary text as evidence.
3. Run independent verification in a separate read-only verification context.
4. Derive testsExecuted/testsPassed only from captured test-run signals; otherwise use null/unavailable.
5. Record narrative conflicts in receipt limitations.
6. Seal the receipt only after its event set and ledger head are fixed.
7. Mark VERIFIED only after a successful independent verification run.
8. Mark ATTESTED only after an explicit signing/attestation implementation and verifier exist; absent in this baseline.
