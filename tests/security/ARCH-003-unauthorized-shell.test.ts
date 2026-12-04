import { describe, expect, it } from 'vitest';
import { ApprovalAuthority, InMemoryApprovalBindingStore } from '../../apps/control-plane/src/policy/approval-binding';
import { GuardedRuntimeBoundary, type RuntimeInvocation, type SecurityEvent } from '../../apps/control-plane/src/security/guarded-runtime';

class FakeProcessProvider {
  calls = 0;
  async execute(): Promise<{ exitCode: number }> {
    this.calls += 1;
    return { exitCode: 0 };
  }
}

class EventCollector {
  readonly events: SecurityEvent[] = [];
  async append(event: SecurityEvent): Promise<void> { this.events.push(event); }
}

const invocation: RuntimeInvocation = {
  workspaceId: 'workspace-1', taskId: 'task-1', attemptId: 'attempt-1',
  actor: { type: 'agent', id: 'agent-1' }, capability: 'shell.privileged',
  params: { command: 'id' },
};

describe('ARCH-003: unauthorized shell is denied at runtime boundary', () => {
  it('denies privileged shell before process creation and records the denial', async () => {
    const provider = new FakeProcessProvider();
    const events = new EventCollector();
    const approvals = new ApprovalAuthority(new InMemoryApprovalBindingStore());
    const runtime = new GuardedRuntimeBoundary(provider, approvals, events);

    const result = await runtime.execute(invocation);

    expect(result.status).toBe('DENIED');
    expect(provider.calls).toBe(0);
    expect(events.events.map((event) => event.eventType)).toEqual(['tool.denied']);
    expect(events.events[0]?.reason).toMatch(/not available/i);
  });

  it('does not treat shell.exec as implicitly allowed when approval is absent', async () => {
    const provider = new FakeProcessProvider();
    const events = new EventCollector();
    const runtime = new GuardedRuntimeBoundary(
      provider,
      new ApprovalAuthority(new InMemoryApprovalBindingStore()),
      events,
    );

    const result = await runtime.execute({ ...invocation, capability: 'shell.exec' });

    expect(result.status).toBe('APPROVAL_REQUIRED');
    expect(provider.calls).toBe(0);
    expect(events.events[0]?.eventType).toBe('tool.approval_required');
  });
});
