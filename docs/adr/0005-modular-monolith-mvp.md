# ADR-0005: Modular monolith for MVP

**Status:** Accepted for baseline. **Date:** 2026-12-03.

## Decision
Start with a modular control-plane process and separate runtime execution processes. Keep packages as boundaries, not prematurely deployed microservices. PostgreSQL is authoritative for control-plane state.

## Consequences
Transactions, migrations, outbox, and module dependency rules remain straightforward. Split services only when measured scaling, reliability, or security requirements justify it.
