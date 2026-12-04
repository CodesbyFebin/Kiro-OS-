import type { Capability } from '@kiro-os/shared-contracts';
import { ApprovalAuthority } from '../policy/approval-binding';
import { evaluatePolicy } from '../policy/policy-engine';

export interface RuntimeInvocation {
  readonly workspaceId: string;
  readonly taskId: string;
  readonly attemptId: string;
  readonly actor: { readonly type: 'agent' | 'user' | 'system'; readonly id: string };
  readonly capability: Capability;
  readonly params: Record<string, unknown>;
  readonly approvalId?: string;
}

export interface RuntimeExecutionResult {
  readonly exitCode: number | null;
  readonly outputHash?: string;
}

/** The raw process provider must remain private behind this boundary in production adapters. */
export interface RuntimeProcessProvider {
  execute(invocation: RuntimeInvocation): Promise<RuntimeExecutionResult>;
}

export interface SecurityEvent {
  readonly eventType: 'tool.denied' | 'tool.approval_required' | 'tool.execution.started' | 'tool.execution.completed';
  readonly workspaceId: string;
  readonly taskId: string;
  readonly attemptId: string;
  readonly actorId: string;
  readonly capability: Capability;
  readonly reason?: string;
  readonly exitCode?: number | null;
}

export interface SecurityEventSink {
  append(event: SecurityEvent): Promise<void>;
}

export type GuardedExecutionResult =
  | { readonly status: 'DENIED'; readonly reason: string }
  | { readonly status: 'APPROVAL_REQUIRED'; readonly reason: string }
  | { readonly status: 'EXECUTED'; readonly result: RuntimeExecutionResult };

/**
 * Mandatory runtime authorization wrapper. The backing process provider is not exposed.
 * Production BrowserPod/E2B adapters must compose this boundary internally so no
 * alternate public method can reach process creation without this check.
 */
export class GuardedRuntimeBoundary {
  readonly #processProvider: RuntimeProcessProvider;
  readonly #approvals: ApprovalAuthority;
  readonly #events: SecurityEventSink;
  readonly #clock: () => string;

  constructor(
    processProvider: RuntimeProcessProvider,
    approvals: ApprovalAuthority,
    events: SecurityEventSink,
    clock: () => string = () => new Date().toISOString(),
  ) {
    this.#processProvider = processProvider;
    this.#approvals = approvals;
    this.#events = events;
    this.#clock = clock;
  }

  async execute(invocation: RuntimeInvocation): Promise<GuardedExecutionResult> {
    const policy = evaluatePolicy(invocation.capability);
    if (policy.outcome === 'DENY') {
      await this.record(invocation, 'tool.denied', policy.reason);
      return { status: 'DENIED', reason: policy.reason };
    }

    if (policy.outcome === 'REQUIRE_APPROVAL') {
      if (!invocation.approvalId) {
        const reason = 'A valid human approval bound to this exact invocation is required';
        await this.record(invocation, 'tool.approval_required', reason);
        return { status: 'APPROVAL_REQUIRED', reason };
      }
      const authorized = await this.#approvals.authorizeAndConsume({
        approvalId: invocation.approvalId,
        workspaceId: invocation.workspaceId,
        capability: invocation.capability,
        params: invocation.params,
        now: this.#clock(),
      });
      if (!authorized) {
        const reason = 'Approval missing, expired, replayed, or not bound to this invocation';
        await this.record(invocation, 'tool.denied', reason);
        return { status: 'DENIED', reason };
      }
    }

    await this.record(invocation, 'tool.execution.started');
    const result = await this.#processProvider.execute(invocation);
    await this.record(invocation, 'tool.execution.completed', undefined, result.exitCode);
    return { status: 'EXECUTED', result };
  }

  private async record(
    invocation: RuntimeInvocation,
    eventType: SecurityEvent['eventType'],
    reason?: string,
    exitCode?: number | null,
  ): Promise<void> {
    const event: SecurityEvent = {
      eventType,
      workspaceId: invocation.workspaceId,
      taskId: invocation.taskId,
      attemptId: invocation.attemptId,
      actorId: invocation.actor.id,
      capability: invocation.capability,
      ...(reason === undefined ? {} : { reason }),
      ...(exitCode === undefined ? {} : { exitCode }),
    };
    await this.#events.append(event);
  }
}
