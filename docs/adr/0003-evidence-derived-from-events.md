# ADR-0003: Evidence is derived from captured events

**Status:** Accepted for baseline. **Date:** 2026-12-03.

## Decision
Keep requested, executed, succeeded, and independently verified claims separate. Derive test outcomes only from captured runtime signals. Use append-only per-workspace event chains and a transactional outbox. Validate policy at tool and runtime boundaries.

## Consequences
Agent narrative is stored only as narrative and cannot promote claims. Hash integrity is not truth. Receipt signing and external attestation remain future work.
