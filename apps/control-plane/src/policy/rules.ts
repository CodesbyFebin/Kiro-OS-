import type { Capability, PolicyOutcome } from '@kiro-os/shared-contracts';

export interface PolicyRule {
  readonly id: string;
  readonly capability: Capability;
  readonly outcome: PolicyOutcome;
  readonly reason: string;
}

/** Minimal deny-by-default MVP policy. A rule must be explicit to permit use. */
export const MVP_RULES: readonly PolicyRule[] = [
  { id: 'mvp-fs-read', capability: 'fs.read', outcome: 'REQUIRE_APPROVAL', reason: 'Read requests require approval until runtime path normalization is enforced' },
  { id: 'mvp-fs-write', capability: 'fs.write', outcome: 'REQUIRE_APPROVAL', reason: 'Writes require human approval bound to the exact workspace and parameters' },
  { id: 'mvp-shell', capability: 'shell.exec', outcome: 'REQUIRE_APPROVAL', reason: 'Shell execution requires a constrained command manifest and exact human approval' },
  { id: 'mvp-shell-privileged', capability: 'shell.privileged', outcome: 'DENY', reason: 'Privileged shell execution is not available in the MVP' },
  { id: 'mvp-fs-delete', capability: 'fs.delete', outcome: 'DENY', reason: 'Destructive filesystem operations are not available in the MVP' },
  { id: 'mvp-net-egress', capability: 'net.egress', outcome: 'REQUIRE_APPROVAL', reason: 'Network egress requires an approved destination and scoped policy' },
  { id: 'mvp-pkg-install', capability: 'pkg.install', outcome: 'REQUIRE_APPROVAL', reason: 'Package installation changes the execution environment' },
  { id: 'mvp-git-commit', capability: 'git.commit', outcome: 'REQUIRE_APPROVAL', reason: 'Git commits are externally visible workspace mutations' },
  { id: 'mvp-secret-read', capability: 'secret.read', outcome: 'DENY', reason: 'Secrets are exposed only through scoped broker handles, not direct reads' },
] as const;
