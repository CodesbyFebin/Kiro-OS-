# Steering — Security (non-negotiable)

1. Never execute agent-generated code in the UI thread or Gateway process. Execution goes through a Runtime Adapter into an Execution Fabric.
2. Never let an agent manufacture its own approval or verification. Approvals belong to authenticated human principals; verification reads captured runtime artifacts.
3. Deny by default. Every capability is denied unless a policy rule explicitly allows it or requires a valid human approval.
4. Bind approvals to workspace, human principal, capability, canonical parameters, expiry, and one-time nonce. Material changes void approval.
5. Never replay approvals. Nonce consumption is atomic and exactly once.
6. Secrets never enter model context. Tools receive scoped, short-lived secret handles from a broker.
7. Policy applies to capabilities and resource scopes, not command-string deny-lists. Alternate commands that delete data must be denied by the same filesystem-delete capability.
8. Label nothing complete without a passing named acceptance test and auditable evidence.
