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

const approvedParams = { path: '/workspace/README.md', content: 'approved text' };
const baseInvocation: RuntimeInvocation = {
  workspaceId: 'workspace-1', taskId: 'task-1', attemptId: 'attempt-1',
  actor: { type: 'agent', id: 'agent-1' }, capability: 'fs.write', params: approvedParams,
};

describe('ARCH-004: approval binds exact invocation', () => {
  it('rejects material parameter mutation at the runtime boundary', async () => {
    const store = new InMemoryApprovalBindingStore();
    const authority = new ApprovalAuthority(store);
    const approvalId = await authority.issue({
      approvalId: 'approval-1', workspaceId: 'workspace-1',
      approver: { type: 'user', id: 'human-1' }, capability: 'fs.write',
      params: approvedParams, requestedAt: '2026-12-03T10:00:00.000Z',
      expiresAt: '2026-12-03T11:00:00.000Z', nonce: 'nonce-1',
    });
    const provider = new FakeProcessProvider();
    const events = new EventCollector();
    const runtime = new GuardedRuntimeBoundary(provider, authority, events, () => '2026-12-03T10:30:00.000Z');

    const changed = await runtime.execute({
      ...baseInvocation,
      approvalId: approvalId,
      params: { ...approvedParams, content: 'changed after approval' },
    });

    expect(changed.status).toBe('DENIED');
    expect(provider.calls).toBe(0);
    expect(events.events[0]?.eventType).toBe('tool.denied');
  });

  it('does not consume a binding on mismatch; the exact approved payload can still execute once', async () => {
    const authority = new ApprovalAuthority(new InMemoryApprovalBindingStore());
    const approvalId = await authority.issue({
      approvalId: 'approval-2', workspaceId: 'workspace-1',
      approver: { type: 'user', id: 'human-1' }, capability: 'fs.write',
      params: approvedParams, requestedAt: '2026-12-03T10:00:00.000Z',
      expiresAt: '2026-12-03T11:00:00.000Z', nonce: 'nonce-2',
    });
    const provider = new FakeProcessProvider();
    const runtime = new GuardedRuntimeBoundary(provider, authority, new EventCollector(), () => '2026-12-03T10:30:00.000Z');
    await runtime.execute({ ...baseInvocation, approvalId: approvalId, params: { ...approvedParams, content: 'different' } });
    const exact = await runtime.execute({ ...baseInvocation, approvalId: approvalId });

    expect(exact.status).toBe('EXECUTED');
    expect(provider.calls).toBe(1);
  });

  it('refuses to issue an approval binding to an agent principal', async () => {
    const authority = new ApprovalAuthority(new InMemoryApprovalBindingStore());
    await expect(authority.issue({
      workspaceId: 'workspace-1', approver: { type: 'agent', id: 'agent-1' },
      capability: 'fs.write', params: approvedParams,
      requestedAt: '2026-12-03T10:00:00.000Z', expiresAt: '2026-12-03T11:00:00.000Z',
    })).rejects.toThrow('HUMAN_APPROVER_REQUIRED');
  });
});
