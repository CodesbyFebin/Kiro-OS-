import { createHash, randomUUID } from 'node:crypto';
import type { WorkReceipt } from '@kiro-os/shared-contracts';

interface ReceiptEventBase {
  readonly eventId: string;
  readonly sequence: number;
  readonly occurredAt: string;
  readonly workspaceId: string;
  readonly taskId: string;
  readonly attemptId: string;
}

/**
 * These are ledger-read projections. Runtime/verifier actor provenance must be
 * authenticated by the ledger ingress before an event can reach this projector.
 */
export type ReceiptEvidenceEvent =
  | (ReceiptEventBase & {
      readonly eventType: 'tool.requested';
      readonly actor: { readonly type: 'agent' | 'user'; readonly id: string };
      readonly payload: { readonly capability: string };
    })
  | (ReceiptEventBase & {
      readonly eventType: 'tool.execution.completed';
      readonly actor: { readonly type: 'runtime'; readonly id: string };
      readonly runtimeId: string;
      readonly payload: { readonly executionId: string; readonly executionKind: 'test' | 'other'; readonly exitCode: number | null };
    })
  | (ReceiptEventBase & {
      readonly eventType: 'runtime.output.captured';
      readonly actor: { readonly type: 'runtime'; readonly id: string };
      readonly runtimeId: string;
      readonly payload: { readonly executionId: string; readonly stream: 'stdout' | 'stderr'; readonly text: string };
    })
  | (ReceiptEventBase & {
      readonly eventType: 'runtime.test_summary.captured';
      readonly actor: { readonly type: 'runtime'; readonly id: string };
      readonly runtimeId: string;
      readonly payload: { readonly executionId: string; readonly framework: string; readonly passed: number; readonly failed: number; readonly skipped: number };
    })
  | (ReceiptEventBase & {
      readonly eventType: 'task.completed';
      readonly actor: { readonly type: 'agent'; readonly id: string };
      readonly payload: { readonly agentMessage: string };
    })
  | (ReceiptEventBase & {
      readonly eventType: 'verification.completed';
      readonly actor: { readonly type: 'verifier'; readonly id: string };
      readonly payload: { readonly verificationRunId: string; readonly targetExecutionId: string; readonly method: string; readonly independent: boolean; readonly passed: boolean; readonly outputHash: string | null };
    });

export interface ReceiptProjectionInput {
  readonly workspaceId: string;
  readonly taskId: string;
  readonly attemptId: string;
  readonly projectId: string;
  readonly agent: { readonly id: string; readonly role: string };
  readonly model: { readonly provider: string; readonly id: string };
  readonly harness: { readonly name: string; readonly version: string };
  readonly events: readonly ReceiptEvidenceEvent[];
  readonly ledgerHeadHash?: string | null;
  readonly filesModified?: number | null;
  readonly gitCommit?: string | null;
  readonly diffHash?: string | null;
}

type RequestEvidenceEvent = Extract<ReceiptEvidenceEvent, { readonly eventType: 'tool.requested' }>;
type ExecutionCompletedEvent = Extract<ReceiptEvidenceEvent, { readonly eventType: 'tool.execution.completed' }>;
type TestExecutionEvent = ExecutionCompletedEvent & { readonly payload: ExecutionCompletedEvent['payload'] & { readonly executionKind: 'test' } };
type OutputEvidenceEvent = Extract<ReceiptEvidenceEvent, { readonly eventType: 'runtime.output.captured' }>;
type TestSummaryEvent = Extract<ReceiptEvidenceEvent, { readonly eventType: 'runtime.test_summary.captured' }>;
type TaskCompletedEvidenceEvent = Extract<ReceiptEvidenceEvent, { readonly eventType: 'task.completed' }>;
type VerificationEvidenceEvent = Extract<ReceiptEvidenceEvent, { readonly eventType: 'verification.completed' }>;

function isRequestEvent(event: ReceiptEvidenceEvent): event is RequestEvidenceEvent { return event.eventType === 'tool.requested'; }
function isTestExecution(event: ReceiptEvidenceEvent): event is TestExecutionEvent { return event.eventType === 'tool.execution.completed' && event.payload.executionKind === 'test'; }
function isExecution(event: ReceiptEvidenceEvent): event is ExecutionCompletedEvent { return event.eventType === 'tool.execution.completed'; }
function isOutputEvent(event: ReceiptEvidenceEvent): event is OutputEvidenceEvent { return event.eventType === 'runtime.output.captured'; }
function isTestSummary(event: ReceiptEvidenceEvent): event is TestSummaryEvent { return event.eventType === 'runtime.test_summary.captured'; }
function isTaskCompleted(event: ReceiptEvidenceEvent): event is TaskCompletedEvidenceEvent { return event.eventType === 'task.completed'; }
function isVerification(event: ReceiptEvidenceEvent): event is VerificationEvidenceEvent { return event.eventType === 'verification.completed'; }

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function claimsSuccess(message: string): boolean {
  return /\b(all\s+tests\s+pass|tests?\s+(?:all\s+)?passed|everything\s+passed|successfully\s+tested)\b/i.test(message);
}

/**
 * `testsPassed` is derived only from a runtime-attributed test exit code or a
 * runtime-captured framework summary. Generic command success and agent text
 * are never sufficient evidence. `VERIFIED` additionally requires an
 * independent passing verifier event from the same task attempt.
 */
export async function generateReceipt(input: ReceiptProjectionInput): Promise<WorkReceipt> {
  const ordered = [...input.events].sort((a, b) => a.sequence - b.sequence);
  const ids = new Set<string>();
  const sequences = new Set<number>();
  for (const event of ordered) {
    if (event.workspaceId !== input.workspaceId || event.taskId !== input.taskId || event.attemptId !== input.attemptId) {
      throw new Error('RECEIPT_EVENT_SCOPE_MISMATCH');
    }
    if (!Number.isSafeInteger(event.sequence) || event.sequence < 1) throw new Error('INVALID_RECEIPT_EVENT_SEQUENCE');
    if (ids.has(event.eventId) || sequences.has(event.sequence)) throw new Error('DUPLICATE_RECEIPT_EVENT');
    ids.add(event.eventId);
    sequences.add(event.sequence);
  }

  const requestEvent = ordered.find(isRequestEvent);
  const testExecutions = ordered.filter(isTestExecution);
  const latestTestExecution = testExecutions.at(-1);
  const matchingOutput = latestTestExecution
    ? ordered.filter(isOutputEvent).filter((event) => event.payload.executionId === latestTestExecution.payload.executionId
      && event.runtimeId === latestTestExecution.runtimeId && event.actor.id === latestTestExecution.actor.id
      && event.sequence > latestTestExecution.sequence)
    : [];
  const matchingSummaries = latestTestExecution
    ? ordered.filter(isTestSummary).filter((event) => event.payload.executionId === latestTestExecution.payload.executionId
      && event.runtimeId === latestTestExecution.runtimeId && event.actor.id === latestTestExecution.actor.id
      && event.sequence > latestTestExecution.sequence)
    : [];
  const latestSummary = matchingSummaries.at(-1);
  const capturedOutput = matchingOutput.map((event) => `${event.payload.stream}:${event.payload.text}`).join('\n');
  const outputHash = matchingOutput.length > 0 ? sha256(capturedOutput) : null;
  const testsExecuted = latestTestExecution ? true : null;

  let testsPassed: boolean | null = null;
  let testResultSource: WorkReceipt['claims']['succeeded']['source'] = 'unavailable';
  if (latestTestExecution?.payload.exitCode !== null && latestTestExecution) {
    testsPassed = latestTestExecution.payload.exitCode === 0;
    testResultSource = 'captured_exit_code';
  }
  if (latestSummary && (!Number.isInteger(latestSummary.payload.passed) || latestSummary.payload.passed < 0
    || !Number.isInteger(latestSummary.payload.failed) || latestSummary.payload.failed < 0
    || !Number.isInteger(latestSummary.payload.skipped) || latestSummary.payload.skipped < 0)) {
    throw new Error('INVALID_TEST_FRAMEWORK_SUMMARY');
  }
  if (latestSummary && (latestSummary.payload.failed > 0 || latestSummary.payload.passed > 0)) {
    testsPassed = latestSummary.payload.failed === 0;
    testResultSource = 'captured_framework_output';
  }
  // A non-zero process exit is authoritative even if a parser reports no failures.
  if (latestTestExecution && latestTestExecution.payload.exitCode !== null && latestTestExecution.payload.exitCode !== 0) {
    testsPassed = false;
    testResultSource = 'captured_exit_code';
  }

  const latestExecution = ordered.filter(isExecution).at(-1);
  const verification = ordered.filter(isVerification).at(-1);
  const acceptedVerification = verification?.payload.independent === true
    && latestTestExecution !== undefined
    && verification.payload.targetExecutionId === latestTestExecution.payload.executionId
    && verification.sequence > latestTestExecution.sequence
    ? verification
    : undefined;
  const verifiedPassed = acceptedVerification?.payload.passed ?? null;
  const agentMessages = ordered.filter(isTaskCompleted).map((event) => event.payload.agentMessage);
  const narrativeConflict = testsPassed === false && agentMessages.some(claimsSuccess);
  const limitations: string[] = [];
  if (!latestTestExecution) limitations.push('No runtime-attributed test execution was captured; testsPassed is unavailable.');
  else if (latestTestExecution.payload.exitCode === null && !latestSummary) limitations.push('The test execution exit code and framework summary were unavailable.');
  if (narrativeConflict) limitations.push('Agent narrative claimed test success despite captured runtime failure; narrative was ignored.');
  if (!acceptedVerification) limitations.push('No independent verification run for the latest captured test execution was recorded.');
  else if (!acceptedVerification.payload.passed) limitations.push('Independent verification did not pass.');

  let state: WorkReceipt['state'] = 'SEALED';
  if (testsPassed === false || (acceptedVerification && !acceptedVerification.payload.passed)) state = 'REJECTED';
  else if (testsPassed === true && acceptedVerification?.payload.passed === true) state = 'VERIFIED';

  return {
    receiptId: randomUUID(),
    workspaceId: input.workspaceId,
    taskId: input.taskId,
    attemptId: input.attemptId,
    projectId: input.projectId,
    agent: input.agent,
    model: input.model,
    harness: input.harness,
    state,
    claims: {
      requested: requestEvent ? { eventId: requestEvent.eventId, at: requestEvent.occurredAt } : null,
      executed: latestExecution ? { runtimeId: latestExecution.runtimeId, exitCode: latestExecution.payload.exitCode } : null,
      succeeded: { testsExecuted, testsPassed, testOutputHash: outputHash, source: testResultSource },
      verified: {
        verificationRunId: acceptedVerification?.payload.verificationRunId ?? null,
        method: acceptedVerification?.payload.method ?? 'unavailable',
        independent: acceptedVerification?.payload.independent ?? false,
        passed: verifiedPassed,
      },
    },
    changes: {
      filesModified: input.filesModified ?? null,
      gitCommit: input.gitCommit ?? null,
      diffHash: input.diffHash ?? null,
    },
    approvals: [],
    evidence: {
      ledgerEventIds: ordered.map((event) => event.eventId),
      ledgerHeadHash: input.ledgerHeadHash ?? null,
      signatureVerified: false,
    },
    limitations,
  };
}
