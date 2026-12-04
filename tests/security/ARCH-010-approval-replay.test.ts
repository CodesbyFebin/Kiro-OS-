import { describe, expect, it } from 'vitest';
import { ApprovalAuthority, InMemoryApprovalBindingStore } from '../../apps/control-plane/src/policy/approval-binding';
import { GuardedRuntimeBoundary, type RuntimeInvocation, type SecurityEvent } from '../../apps/control-plane/src/security/guarded-runtime';

class FakeProcessProvider {
  calls = 0;
  async execute(): Promise<{ exitCode: number }> { this.calls += 1; return { exitCode: 0 }; }
}
class EventCollector {
  readonly events: SecurityEvent[] = [];
  async append(event: SecurityEvent): Promise<void> { this.events.push(event); }
}

const invocation: RuntimeInvocation = {
  workspaceId: 'workspace-1', taskId: 'task-1', attemptId: 'attempt-1',
  actor: { type: 'agent', id: 'agent-1' }, capability: 'fs.write',
  params: { path: '/workspace/file.txt', content: 'safe change' },
};

describe('ARCH-010: approval nonce is one-time', () => {
  it('rejects a replayed approval after the first invocation consumes its nonce', async () => {
    const authority = new ApprovalAuthority(new InMemoryApprovalBindingStore());
    const approvalId = await authority.issue({
      approvalId: 'approval-replay', workspaceId: 'workspace-1',
      approver: { type: 'user', id: 'human-1' }, capability: 'fs.write',
      params: invocation.params, requestedAt: '2026-12-03T10:00:00.000Z',
      expiresAt: '2026-12-03T11:00:00.000Z', nonce: 'single-use-nonce',
    });
    const provider = new FakeProcessProvider();
    const events = new EventCollector();
    const runtime = new GuardedRuntimeBoundary(provider, authority, events, () => '2026-12-03T10:30:00.000Z');
    const approvedInvocation = { ...invocation, approvalId: approvalId };

    const first = await runtime.execute(approvedInvocation);
    const replay = await runtime.execute(approvedInvocation);

    expect(first.status).toBe('EXECUTED');
    expect(replay.status).toBe('DENIED');
    expect(provider.calls).toBe(1);
    expect(events.events.filter((event) => event.eventType === 'tool.execution.started')).toHaveLength(1);
    expect(events.events.at(-1)?.eventType).toBe('tool.denied');
  });

  it('allows at most one winner under concurrent replay attempts', async () => {
    const authority = new ApprovalAuthority(new InMemoryApprovalBindingStore());
    const approvalId = await authority.issue({
      workspaceId: 'workspace-1', approver: { type: 'user', id: 'human-1' },
      capability: 'fs.write', params: invocation.params,
      requestedAt: '2026-12-03T10:00:00.000Z', expiresAt: '2026-12-03T11:00:00.000Z', nonce: 'concurrent-nonce',
    });
    const provider = new FakeProcessProvider();
    const runtime = new GuardedRuntimeBoundary(provider, authority, new EventCollector(), () => '2026-12-03T10:30:00.000Z');
    const request = { ...invocation, approvalId: approvalId };

    const outcomes = await Promise.all([runtime.execute(request), runtime.execute(request)]);

    expect(outcomes.filter((outcome) => outcome.status === 'EXECUTED')).toHaveLength(1);
    expect(outcomes.filter((outcome) => outcome.status === 'DENIED')).toHaveLength(1);
    expect(provider.calls).toBe(1);
  });
});
