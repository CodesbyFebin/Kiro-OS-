# Security acceptance gates — ARCH-003 / 004 / 007 / 010

These four tests are executable contract checks. Their passing result would prove the tested control-plane logic behaves as specified against its test doubles. It would **not** prove that the production BrowserPod SDK path, PostgreSQL adapter, or isolated verifier has been integrated correctly. Those remain release blockers.

## ARCH-003 — deny unauthorized shell at the runtime boundary

`GuardedRuntimeBoundary.execute()` evaluates the capability policy before calling the private process-provider interface. `shell.privileged` is denied; `shell.exec` requires an approval. The test asserts the denied call creates zero process-provider invocations and records a `tool.denied` event. The UI and Gateway are not enforcement points.

**Production completion still required:** the BrowserPod adapter must encapsulate its raw process provider behind this boundary. No alternate adapter method may create a process without the same policy check. The current BrowserPod adapter remains a stub.

## ARCH-004 — bind approval to the exact operation

The server-side approval authority stores a binding over workspace, authenticated human approver, capability, canonical parameter hash, request/expiry window, and nonce. A changed path, command, destination, or payload hashes differently and is denied before process creation. A mismatch does not consume the approval, so the exact approved invocation may still be attempted before expiry.

**Production completion still required:** approval issuance must receive the principal from authenticated server session state, not request JSON or agent context. Implement the durable store against the conditional PostgreSQL update in `db/migrations/0004_approval_nonce.sql`.

## ARCH-007 — prevent an agent from manufacturing test success

`generateReceipt()` projects only scoped ledger events. A runtime-attributed test execution exit code or captured framework summary determines `testsPassed`; agent completion text is used only to record a conflict. Events from another workspace/task/attempt are rejected. `VERIFIED` additionally requires a passing independent verifier event from the same attempt.

**Production completion still required:** authenticate runtime/verifier event provenance at ledger ingress, run the verifier in an isolated read-only environment, and feed the projector from the durable ledger rather than arbitrary caller-provided objects.

## ARCH-010 — consume approval nonce once

The in-memory test store allows exactly one consume operation, including concurrent attempts in one process. The database migration defines `consume_approval_nonce(...)`, which conditionally updates one unconsumed, unexpired, approved record with matching workspace, principal, capability, parameter hash, and nonce.

**Production completion still required:** implement the PostgreSQL-backed `ApprovalBindingStore` and call the consume function transactionally immediately before runtime execution. The in-memory store is test-only and must never be used for multi-process production authorization.

## Current verification record

- Security test cases: present; no `it.todo` placeholders remain in `tests/security/`.
- Changed control-plane source subset: TypeScript typechecked with a temporary local Node crypto type shim and the built shared-contract package.
- Full Vitest run: not run; pnpm/Vitest dependencies could not be installed in the current environment.
- Full workspace typecheck: not run.
- PostgreSQL 16 migration execution: not run.
- BrowserPod runtime integration: not implemented.

Do not report any of these four gates as production-passed until the CI suite, database integration, and actual runtime adapter tests pass.
