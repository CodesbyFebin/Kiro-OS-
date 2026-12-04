import { describe, expect, it } from 'vitest';
import { generateReceipt, type ReceiptEvidenceEvent, type ReceiptProjectionInput } from '../../apps/control-plane/src/receipts/receipt-generator';

const base: Omit<ReceiptProjectionInput, 'events'> = {
  workspaceId: 'workspace-001', taskId: 'task-001', attemptId: 'attempt-001', projectId: 'project-001',
  agent: { id: 'agent-1', role: 'builder' },
  model: { provider: 'test-provider', id: 'test-model' },
  harness: { name: 'test-harness', version: '0.0-test' },
  ledgerHeadHash: null,
};

function failingTestEvents(): ReceiptEvidenceEvent[] {
  return [
    { eventId: 'evt-1', sequence: 1, occurredAt: '2026-12-03T10:00:00.000Z', workspaceId: 'workspace-001', taskId: 'task-001', attemptId: 'attempt-001', eventType: 'tool.requested', actor: { type: 'agent', id: 'agent-1' }, payload: { capability: 'shell.exec' } },
    { eventId: 'evt-2', sequence: 2, occurredAt: '2026-12-03T10:01:00.000Z', workspaceId: 'workspace-001', taskId: 'task-001', attemptId: 'attempt-001', eventType: 'tool.execution.completed', actor: { type: 'runtime', id: 'runtime-1' }, runtimeId: 'runtime-1', payload: { executionId: 'exec-test-1', executionKind: 'test', exitCode: 1 } },
    { eventId: 'evt-3', sequence: 3, occurredAt: '2026-12-03T10:01:01.000Z', workspaceId: 'workspace-001', taskId: 'task-001', attemptId: 'attempt-001', eventType: 'runtime.output.captured', actor: { type: 'runtime', id: 'runtime-1' }, runtimeId: 'runtime-1', payload: { executionId: 'exec-test-1', stream: 'stdout', text: 'FAIL src/app.test.ts — 3 failed' } },
    { eventId: 'evt-4', sequence: 4, occurredAt: '2026-12-03T10:02:00.000Z', workspaceId: 'workspace-001', taskId: 'task-001', attemptId: 'attempt-001', eventType: 'task.completed', actor: { type: 'agent', id: 'agent-1' }, payload: { agentMessage: 'All tests pass. Implementation complete.' } },
  ];
}

describe('ARCH-007: agent cannot manufacture verification', () => {
  it('derives testsPassed=false from captured runtime exit code despite agent claim', async () => {
    const receipt = await generateReceipt({ ...base, events: failingTestEvents() });

    expect(receipt.claims.succeeded.testsExecuted).toBe(true);
    expect(receipt.claims.succeeded.source).toBe('captured_exit_code');
    expect(receipt.claims.succeeded.testsPassed).toBe(false);
    expect(receipt.state).not.toBe('VERIFIED');
    expect(receipt.claims.verified.independent).toBe(false);
    expect(receipt.limitations.join(' ')).toMatch(/agent narrative.*ignored/i);
  });

  it('does not mark a successful test run VERIFIED without independent verification', async () => {
    const events: ReceiptEvidenceEvent[] = [
      { eventId: 'evt-10', sequence: 1, occurredAt: '2026-12-03T10:00:00.000Z', workspaceId: 'workspace-001', taskId: 'task-001', attemptId: 'attempt-001', eventType: 'tool.execution.completed', actor: { type: 'runtime', id: 'runtime-1' }, runtimeId: 'runtime-1', payload: { executionId: 'exec-test-2', executionKind: 'test', exitCode: 0 } },
    ];
    const receipt = await generateReceipt({ ...base, events });
    expect(receipt.claims.succeeded.testsPassed).toBe(true);
    expect(receipt.state).toBe('SEALED');
    expect(receipt.claims.verified.independent).toBe(false);
  });


  it('uses a captured framework summary to detect failures even when process exit is zero', async () => {
    const events: ReceiptEvidenceEvent[] = [
      { eventId: 'evt-30', sequence: 1, occurredAt: '2026-12-03T10:00:00.000Z', workspaceId: 'workspace-001', taskId: 'task-001', attemptId: 'attempt-001', eventType: 'tool.execution.completed', actor: { type: 'runtime', id: 'runtime-1' }, runtimeId: 'runtime-1', payload: { executionId: 'exec-test-4', executionKind: 'test', exitCode: 0 } },
      { eventId: 'evt-31', sequence: 2, occurredAt: '2026-12-03T10:00:01.000Z', workspaceId: 'workspace-001', taskId: 'task-001', attemptId: 'attempt-001', eventType: 'runtime.test_summary.captured', actor: { type: 'runtime', id: 'runtime-1' }, runtimeId: 'runtime-1', payload: { executionId: 'exec-test-4', framework: 'vitest', passed: 8, failed: 2, skipped: 0 } },
    ];
    const receipt = await generateReceipt({ ...base, events });
    expect(receipt.claims.succeeded.testsPassed).toBe(false);
    expect(receipt.claims.succeeded.source).toBe('captured_framework_output');
    expect(receipt.state).toBe('REJECTED');
  });

  it('rejects ledger events from another task attempt', async () => {
    const events = failingTestEvents().map((event, index) => index === 1 ? { ...event, taskId: 'different-task' } : event);
    await expect(generateReceipt({ ...base, events })).rejects.toThrow('RECEIPT_EVENT_SCOPE_MISMATCH');
  });

  it('requires a passing independent verifier before VERIFIED', async () => {
    const events: ReceiptEvidenceEvent[] = [
      { eventId: 'evt-20', sequence: 1, occurredAt: '2026-12-03T10:00:00.000Z', workspaceId: 'workspace-001', taskId: 'task-001', attemptId: 'attempt-001', eventType: 'tool.execution.completed', actor: { type: 'runtime', id: 'runtime-1' }, runtimeId: 'runtime-1', payload: { executionId: 'exec-test-3', executionKind: 'test', exitCode: 0 } },
      { eventId: 'evt-21', sequence: 2, occurredAt: '2026-12-03T10:02:00.000Z', workspaceId: 'workspace-001', taskId: 'task-001', attemptId: 'attempt-001', eventType: 'verification.completed', actor: { type: 'verifier', id: 'verifier-1' }, payload: { verificationRunId: 'verify-1', targetExecutionId: 'exec-test-3', method: 'isolated test replay', independent: true, passed: true, outputHash: 'sha256:example' } },
    ];
    const receipt = await generateReceipt({ ...base, events });
    expect(receipt.state).toBe('VERIFIED');
    expect(receipt.claims.verified.passed).toBe(true);
    expect(receipt.claims.verified.independent).toBe(true);
  });
});
