# ADR-0001: Seven-plane architecture

**Status:** Accepted for baseline. **Date:** 2026-12-03.

## Context
Agent harness lifecycle, project orchestration, runtime execution, tool access, and evidence persistence have different trust and ownership concerns.

## Decision
Use seven planes: Surface, Harness Gateway, Orchestration, Runtime Adapter, Execution Fabric, Tool Fabric, Trust & Persistence. Give each plane one accountable owner and a must-never-own list.

## Consequences
The MVP can remain a modular monolith while preserving contracts. Plane boundaries are logical contracts, not a claim that seven deployable services exist. Architecture tests must detect ownership drift.
