export type Capability =
  | 'fs.read' | 'fs.write' | 'fs.delete'
  | 'shell.exec' | 'shell.privileged'
  | 'net.egress' | 'pkg.install' | 'git.commit' | 'secret.read';

export type PolicyOutcome = 'ALLOW' | 'REQUIRE_APPROVAL' | 'DENY';

export interface PolicyDecision {
  readonly outcome: PolicyOutcome;
  readonly capability: Capability;
  readonly reason: string;
  readonly ruleId: string;
}

/** A stored binding is created only after a server-authenticated human approval. */
export interface ApprovalBinding {
  readonly approvalId: string;
  readonly workspaceId: string;
  readonly principal: string;
  readonly principalType: 'user';
  readonly capability: Capability;
  readonly paramsHash: string;
  readonly requestedAt: string;
  readonly expiresAt: string;
  readonly nonce: string;
}

export interface ApprovalContext {
  readonly workspaceId: string;
  readonly principal: string;
  readonly principalType: 'user';
  readonly capability: Capability;
  readonly paramsHash: string;
  readonly now: string;
}

/** Pure binding check. One-time nonce consumption is a separate atomic operation. */
export function bindingMatches(binding: ApprovalBinding, context: ApprovalContext): boolean {
  const now = Date.parse(context.now);
  const requestedAt = Date.parse(binding.requestedAt);
  const expiresAt = Date.parse(binding.expiresAt);
  return binding.principalType === 'user'
    && context.principalType === 'user'
    && binding.workspaceId === context.workspaceId
    && binding.principal === context.principal
    && binding.capability === context.capability
    && binding.paramsHash === context.paramsHash
    && Number.isFinite(now)
    && Number.isFinite(requestedAt)
    && Number.isFinite(expiresAt)
    && requestedAt <= now
    && now < expiresAt
    && requestedAt < expiresAt
    && binding.nonce.length > 0;
}
