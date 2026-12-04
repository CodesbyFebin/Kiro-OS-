# Runbook — Receipt Verification

1. Verify receipt schema version and required fields.
2. Resolve all event IDs and confirm they belong to the receipt workspace/task.
3. Recompute payload/event hashes using the declared canonicalization version.
4. Verify sequence continuity and previous-hash linkage against a trusted ledger head.
5. Match the execution record to runtime ID and captured exit status/output hash.
6. Confirm approval binding includes workspace, human principal, capability, parameters, expiry, and consumed nonce.
7. Confirm the independent verification run read immutable artifacts and records its method/version.
8. Treat unavailable evidence as unknown, not success.
9. Confirm any signature independently; baseline receipts are unsigned.
