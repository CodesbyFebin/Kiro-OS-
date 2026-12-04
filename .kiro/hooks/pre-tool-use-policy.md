# Hook — Pre Tool Use Policy

Before any tool operation:

1. Resolve the requested capability from a registered tool manifest; reject unknown tools.
2. Normalize parameters using versioned canonical JSON; compute the binding digest.
3. Authenticate workspace and principal context independently of agent-supplied fields.
4. Ask Policy Engine for DENY, REQUIRE_APPROVAL, or ALLOW.
5. On REQUIRE_APPROVAL, durably record the pending request and suspend execution.
6. On approval, atomically consume nonce and re-check exact binding, expiry, and current policy.
7. Re-check authorization at the runtime boundary immediately before the operation.
8. Append request, decision, execution start, and execution result events.
9. Never treat a UI button state or agent statement as authorization.

Any failed check is DENY. This document is guidance until the hook is wired to the execution path.
