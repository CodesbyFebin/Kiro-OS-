# Evidence Model — Four Separate Claims

A work receipt exposes four independent claims:

1. **Requested:** a request event was captured. This establishes what the system recorded as requested, not that it was accepted or executed.
2. **Executed:** a runtime record identifies the runtime, operation, and exit status or equivalent execution outcome. An approval alone is not execution.
3. **Succeeded:** captured exit status and/or structured framework output supports the result. Agent narrative is never a source for `testsPassed`. Missing or ambiguous evidence yields `null`/unavailable, not success.
4. **Verified:** a separate verification run evaluated captured artifacts using a declared method. This is not implied by task completion.

## Integrity fields

Events should carry stable event IDs, workspace-scoped monotonic sequence, actor identity/type, runtime identity, trusted timestamp provenance, canonical input/output digests, previous event hash, event hash, tool/runtime version, and approval references. Canonical serialization must be versioned.

## What hashes do and do not prove

A hash chain can make later modification detectable relative to a known chain head. It does not prove the input source was authentic, the runtime behaved honestly, timestamps were trusted, test selection was adequate, or the test result was correct. Signature/attestation is a separate future feature and must include key identity, algorithm, key custody, and verification status.

## Conflict handling

When an agent's narrative conflicts with runtime evidence, the receipt follows captured runtime evidence and records the conflict in limitations. Missing evidence remains unavailable. A cancelled or crashed run with uncertain effects is marked `UNKNOWN_SIDE_EFFECT`.
