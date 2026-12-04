export type ActorType = 'user'|'agent'|'system'|'runtime'|'verifier'|'verifier';
export interface Actor { readonly type: ActorType; readonly id: string; }
export type EventType =
  | 'session.created'|'session.capabilities.negotiated'|'session.closed'
  | 'task.planned'|'task.started'|'task.blocked'|'task.completed'
  | 'tool.requested'|'tool.denied'|'tool.approval_required'|'tool.execution.started'|'tool.execution.completed'
  | 'approval.requested'|'approval.decided'|'approval.expired'
  | 'runtime.output.captured'|'runtime.test_summary.captured'|'git.commit.created'
  | 'verification.started'|'verification.completed'|'receipt.sealed'|'receipt.verified'
  | 'capability.unavailable'|'runtime.side_effect.unknown';

/** Canonical event body must be versioned before hashing. */
export interface EventEnvelope {
  readonly schemaVersion: 1;
  readonly eventId: string;
  readonly workspaceId: string;
  readonly taskId: string | null;
  readonly attemptId: string | null;
  readonly sequence: number;
  readonly eventType: EventType;
  readonly actor: Actor;
  readonly runtimeId: string | null;
  readonly occurredAt: string;
  readonly timestampSource: 'server_clock'|'runtime_clock'|'unknown';
  readonly payloadHash: string;
  readonly previousEventHash: string | null;
  readonly eventHash: string;
}
