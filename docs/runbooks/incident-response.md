# Runbook — Incident Response

1. Stop new task scheduling and deny new privileged tool requests.
2. Preserve runtime IDs, workspace IDs, event ranges, approval IDs, timestamps, and affected artifact hashes.
3. Do not destroy a runtime until volatile evidence is captured, unless immediate containment requires termination.
4. Record possible side effects as unknown until verified.
5. Revoke scoped credentials and invalidate outstanding approvals/nonces.
6. Check cross-workspace access, egress, secret exposure, and ledger continuity.
7. Restore from trusted snapshots only after integrity review.
8. Publish a factual incident note; distinguish observed facts from hypotheses.

This runbook is procedural guidance, not automated incident handling.
