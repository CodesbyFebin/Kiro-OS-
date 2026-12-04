/** Plane ownership contract. Ownership is normative; enforcement is pending. */
export type PlaneId =
  | 'surface' | 'gateway' | 'orchestration' | 'runtime-adapter'
  | 'execution-fabric' | 'tool-fabric' | 'trust-persistence';

export interface PlaneContract {
  readonly id: PlaneId;
  readonly owns: readonly string[];
  readonly mustNeverOwn: readonly string[];
  readonly contract: string;
}

export const PLANE_CONTRACTS: readonly PlaneContract[] = [
  { id: 'surface', owns: ['rendering','user-interaction','human-decisions','event-projection'], mustNeverOwn: ['agent-execution','secret-storage','policy-evaluation'], contract: 'packages/shared-contracts/src/planes.ts#SurfacePlane' },
  { id: 'gateway', owns: ['session-lifecycle','transport-adaptation','capability-negotiation','authentication','event-normalization','reconnect'], mustNeverOwn: ['project-planning','tool-execution','approval-decisions'], contract: 'packages/harness-gateway/src/index.ts' },
  { id: 'orchestration', owns: ['task-graph','spec-decomposition','agent-assignment','scheduling','cross-session-coordination','independent-verification','replanning'], mustNeverOwn: ['agent-turn-loop','shell-execution','transport-management'], contract: 'packages/orchestration/src/index.ts' },
  { id: 'runtime-adapter', owns: ['backend-selection','runtime-lifecycle','capability-reporting'], mustNeverOwn: ['agent-reasoning','approval-policy','evidence-derivation'], contract: 'packages/runtime-adapters/src/index.ts' },
  { id: 'execution-fabric', owns: ['process-isolation','filesystem','resource-limits','network-enforcement'], mustNeverOwn: ['approval-policy','agent-context','receipt-generation'], contract: 'runtimes/browserpod/adapter.ts' },
  { id: 'tool-fabric', owns: ['capability-registration','tool-execution','credential-scoping'], mustNeverOwn: ['unrestricted-credential-access','approval-decisions'], contract: 'packages/tool-fabric/src/index.ts' },
  { id: 'trust-persistence', owns: ['authorization-records','evidence-ledger','receipts','audit','workspace-state','session-persistence'], mustNeverOwn: ['agent-generated-truth-claims','execution','model-calls'], contract: 'packages/evidence-ledger/src/index.ts' },
] as const;
