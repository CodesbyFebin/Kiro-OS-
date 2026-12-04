# KIRO OS v3 — Optimized Architecture Pack

**Status:** Proposed architecture and implementation blueprint  
**Purpose:** Evolve KIRO OS into a secure, reliable, evidence-first Agentic Development OS.

## Documents
- architecture.md — target system design, trust boundaries, contracts, data model and operations.
- implementation-roadmap.md — sequenced delivery, milestones and acceptance gates.
- threat-model.md — trust boundaries, abuse cases and mitigations.
- decisions.md — architecture decisions and trade-offs.

## Core design choices
1. Modular monolith first, with independently scalable workers. Avoid premature microservices.
2. Separate control, execution and evidence planes.
3. PostgreSQL is the source of truth; large immutable artifacts use object storage.
4. Sandbox, Git, model, artifact and queue providers are replaceable behind contracts.
5. Default-deny capabilities, short-lived credentials and explicit network/filesystem grants.
6. UI status and receipts derive from measured provider output or are labelled estimated/unavailable.
7. Human approval binds exact intent and expires when bound inputs change.

## Relationship to existing roadmap
This is a proposed target architecture, not a claim that components are implemented. Use it with the existing 100-feature roadmap and v2 review. Implement safety and truthfulness milestones before public multi-user execution.

## Non-goals for the first release
- No Kubernetes requirement or microservice-per-agent design.
- No claim that browser v86 emulation equals a hardware-isolated cloud VM.
- No zkVM proof claim until a real guest/prover/verifier pipeline exists.
- No autonomous push, deploy, destructive action or credential access without explicit grants and required approval.