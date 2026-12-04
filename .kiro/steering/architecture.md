# Steering — Architecture

1. One owner per plane; keep `planes.ts`, ADRs, and dependency graph aligned.
2. Surface is a projection and decision interface only. No execution or long-lived secret custody.
3. Gateway manages harness sessions/transports/capability snapshots; it does not run the model turn loop.
4. Orchestrator plans project tasks and delegates agent turns to the harness.
5. Runtime adapter reports actual capabilities; it does not invent support.
6. Execution fabric enforces process, filesystem, network, and resource boundaries.
7. Tool Fabric routes only registered capabilities through policy and runtime checks.
8. Trust & Persistence derives records from captured events, never agent narratives.
9. Keep the MVP a modular monolith plus separate runtime processes; avoid premature microservices.
