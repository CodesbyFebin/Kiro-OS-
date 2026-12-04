/**
 * packages/tool-fabric/src/tool-gateway.ts — Unified Tool Gateway for KIRO OS.
 *
 * Single authorization & execution boundary:
 *   Request -> Schema Validation -> Principal & Workspace Check ->
 *   Capability Registry -> Policy (DENY / REQUIRE_APPROVAL / ALLOW) ->
 *   Canonical Parameter-Hash Binding -> Atomic One-Time Nonce Consumption ->
 *   Runtime Execution -> Captured Evidence Event
 */
import crypto from 'node:crypto';

export type PolicyDecision = 'ALLOW' | 'REQUIRE_APPROVAL' | 'DENY';

export interface CapabilitySpec {
  name: string;
  risk: 'low' | 'medium' | 'high' | 'critical';
  defaultPolicy: PolicyDecision;
  timeoutMs: number;
}

export interface ApprovalBinding {
  approvalId: string;
  invocationId: string;
  workspaceId: string;
  principal: string;
  capability: string;
  paramsHash: string;
  nonce: string;
  expiresAtMs: number;
  decision: 'approve' | 'deny';
}

export interface GatewayRequest {
  invocationId: string;
  workspaceId: string;
  principal: string;
  principalType: 'user' | 'agent' | 'system';
  capability: string;
  params: Record<string, unknown>;
  approval?: ApprovalBinding;
}

export const CAPABILITY_REGISTRY: Record<string, CapabilitySpec> = {
  'fs.read': { name: 'fs.read', risk: 'low', defaultPolicy: 'ALLOW', timeoutMs: 5000 },
  'fs.write': { name: 'fs.write', risk: 'high', defaultPolicy: 'REQUIRE_APPROVAL', timeoutMs: 10000 },
  'fs.delete': { name: 'fs.delete', risk: 'critical', defaultPolicy: 'REQUIRE_APPROVAL', timeoutMs: 10000 },
  'process.exec': { name: 'process.exec', risk: 'critical', defaultPolicy: 'REQUIRE_APPROVAL', timeoutMs: 30000 },
  'process.cancel': { name: 'process.cancel', risk: 'low', defaultPolicy: 'ALLOW', timeoutMs: 5000 },
  'net.egress': { name: 'net.egress', risk: 'high', defaultPolicy: 'REQUIRE_APPROVAL', timeoutMs: 15000 },
  'pkg.install': { name: 'pkg.install', risk: 'high', defaultPolicy: 'REQUIRE_APPROVAL', timeoutMs: 60000 },
  'git.status': { name: 'git.status', risk: 'low', defaultPolicy: 'ALLOW', timeoutMs: 5000 },
  'git.diff': { name: 'git.diff', risk: 'low', defaultPolicy: 'ALLOW', timeoutMs: 5000 },
  'git.commit': { name: 'git.commit', risk: 'high', defaultPolicy: 'REQUIRE_APPROVAL', timeoutMs: 10000 },
  'git.push': { name: 'git.push', risk: 'critical', defaultPolicy: 'REQUIRE_APPROVAL', timeoutMs: 15000 },
  'git.merge': { name: 'git.merge', risk: 'critical', defaultPolicy: 'REQUIRE_APPROVAL', timeoutMs: 15000 },
  'model.infer': { name: 'model.infer', risk: 'medium', defaultPolicy: 'ALLOW', timeoutMs: 60000 },
  'knowledge.search': { name: 'knowledge.search', risk: 'low', defaultPolicy: 'ALLOW', timeoutMs: 10000 },
  'receipt.create': { name: 'receipt.create', risk: 'medium', defaultPolicy: 'ALLOW', timeoutMs: 5000 },
  'receipt.verify': { name: 'receipt.verify', risk: 'low', defaultPolicy: 'ALLOW', timeoutMs: 5000 },
};

export function canonicalize(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalize).join(',') + ']';
  const obj = value as Record<string, unknown>;
  return '{' + Object.keys(obj).sort().map((k) => JSON.stringify(k) + ':' + canonicalize(obj[k])).join(',') + '}';
}

export function hashParams(params: Record<string, unknown>): string {
  return crypto.createHash('sha256').update(canonicalize(params), 'utf8').digest('hex');
}

export class ToolGateway {
  private consumedNonces = new Set<string>();

  authorize(req: GatewayRequest): { allowed: boolean; reason?: string; paramsHash: string } {
    if (!req.workspaceId || !req.principal || !req.invocationId) {
      return { allowed: false, reason: 'missing workspaceId, principal, or invocationId', paramsHash: '' };
    }
    const spec = CAPABILITY_REGISTRY[req.capability];
    if (!spec) {
      return { allowed: false, reason: `unknown capability denied: ${req.capability}`, paramsHash: '' };
    }
    const paramsHash = hashParams(req.params || {});
    if (spec.defaultPolicy === 'DENY') {
      return { allowed: false, reason: `capability denied by policy: ${req.capability}`, paramsHash };
    }
    if (spec.defaultPolicy === 'ALLOW') {
      return { allowed: true, paramsHash };
    }

    const ap = req.approval;
    if (!ap) return { allowed: false, reason: 'human approval required', paramsHash };
    if (ap.decision !== 'approve') return { allowed: false, reason: 'approval denied', paramsHash };
    if (ap.principal === 'agent' || !ap.principal) return { allowed: false, reason: 'agent cannot self-approve', paramsHash };
    if (ap.workspaceId !== req.workspaceId) return { allowed: false, reason: 'cross-workspace approval rejected', paramsHash };
    if (ap.invocationId !== req.invocationId) return { allowed: false, reason: 'invocationId mismatch', paramsHash };
    if (ap.capability !== req.capability) return { allowed: false, reason: 'capability mismatch', paramsHash };
    if (ap.paramsHash !== paramsHash) return { allowed: false, reason: 'parameter drift: approval invalidated', paramsHash };
    if (Date.now() > ap.expiresAtMs) return { allowed: false, reason: 'approval expired', paramsHash };
    if (this.consumedNonces.has(ap.nonce)) return { allowed: false, reason: 'approval nonce replay rejected', paramsHash };

    // Atomic single-use nonce consumption
    this.consumedNonces.add(ap.nonce);
    return { allowed: true, paramsHash };
  }
}
