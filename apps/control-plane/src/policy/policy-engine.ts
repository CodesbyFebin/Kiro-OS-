import type { Capability, PolicyDecision } from '@kiro-os/shared-contracts';
import { MVP_RULES } from './rules';

/** Missing rules fail closed. This is the synchronous policy decision function. */
export function evaluatePolicy(capability: Capability): PolicyDecision {
  const rule = MVP_RULES.find((candidate) => candidate.capability === capability);
  if (!rule) {
    return { outcome: 'DENY', capability, ruleId: 'default-deny', reason: 'No explicit policy rule grants this capability' };
  }
  return { outcome: rule.outcome, capability, ruleId: rule.id, reason: rule.reason };
}
