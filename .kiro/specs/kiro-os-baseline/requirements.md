# Requirements — Kiro OS Baseline v1.0

## Glossary
- **Plane:** one of seven horizontal ownership layers.
- **Harness:** external ACP-speaking agent process; Kiro OS does not embed its turn loop.
- **Runtime:** isolated execution environment; BrowserPod is the proposed MVP target.
- **Receipt:** event-derived record separating requested, executed, succeeded, and verified claims.

## R1 — Transport and capability separation
- **R1.1** WHEN a harness session initializes, THE Gateway SHALL record the negotiated, versioned capability snapshot before any session-scoped method is accepted.
- **R1.2** IF a client requests a capability not declared by the negotiated harness snapshot, THEN THE Gateway SHALL reject with `CAPABILITY_UNAVAILABLE` and append a capability-unavailable event.
- **R1.3** THE Gateway SHALL NOT silently emulate or degrade an undeclared capability.

## R2 — Orchestration ownership
- **R2.1** THE Orchestrator SHALL own project task graphs, agent assignment, scheduling, and replanning.
- **R2.2** THE Orchestrator SHALL NOT implement an agent turn loop or invoke tools directly; turns are delegated to an external harness session.

## R3 — Runtime-boundary authorization
- **R3.1** WHEN any tool invocation is requested, THE Tool Gateway SHALL call the Policy Engine synchronously before execution and THE Runtime Boundary SHALL independently validate the authorization context before performing the operation.
- **R3.2** IF the outcome is `REQUIRE_APPROVAL`, THEN execution SHALL be suspended and an approval request SHALL be durably recorded.
- **R3.3** IF any material parameter, workspace, principal, capability, or validity window changes after approval, THEN the prior approval SHALL be invalid.
- **R3.4** THE Approval Center SHALL NOT be the sole enforcement mechanism.

## R4 — Evidence separation
- **R4.1** THE Receipt Generator SHALL derive test outcomes only from captured runtime exit status or captured framework output.
- **R4.2** IF agent narrative conflicts with captured output, THEN the receipt SHALL follow captured output and record the conflict.
- **R4.3** THE Ledger SHALL append events with workspace-scoped monotonic sequence, canonical event digest, and previous-event hash; appends SHALL serialize transactionally.

## R5 — Explicit runtime capability reporting
- **R5.1** THE Runtime Adapter SHALL expose a capability snapshot tied to an exact runtime/SDK version and dated documentation/probe evidence.
- **R5.2** THE Client SHALL render unsupported or unknown capabilities as unavailable.
- **R5.3** THE Project SHALL NOT claim unrestricted Linux, zero-backend, or unrestricted network operation.

## R6 — Acceptance gates
- **R6.1** THE repository SHALL NOT label a capability complete until a named acceptance test passes in CI.
- **R6.2** CI SHALL block release when ARCH-003, ARCH-004, ARCH-007, or ARCH-010 fail.
- **R6.3** Pending gates SHALL be visible as pending and SHALL NOT be counted as passing merely because they are skipped or marked todo.
