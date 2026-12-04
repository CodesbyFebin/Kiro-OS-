import type { EventEnvelope } from './events';
export interface WorkReceiptClaims {
  readonly requested: { readonly eventId: string; readonly at: string } | null;
  readonly executed: { readonly runtimeId: string; readonly exitCode: number | null } | null;
  readonly succeeded: {
    readonly testsExecuted: boolean | null;
    readonly testsPassed: boolean | null;
    readonly testOutputHash: string | null;
    readonly source: 'captured_exit_code'|'captured_framework_output'|'unavailable';
  };
  readonly verified: { readonly verificationRunId: string | null; readonly method: string; readonly independent: boolean; readonly passed: boolean | null };
}
export interface WorkReceipt {
  readonly receiptId: string;
  readonly workspaceId: string;
  readonly taskId: string;
  readonly attemptId: string;
  readonly projectId: string;
  readonly agent: { readonly id: string; readonly role: string };
  readonly model: { readonly provider: string; readonly id: string };
  readonly harness: { readonly name: string; readonly version: string };
  readonly state: 'COLLECTING'|'SEALED'|'VERIFYING'|'VERIFIED'|'ATTESTED'|'REJECTED';
  readonly claims: WorkReceiptClaims;
  readonly changes: { readonly filesModified: number | null; readonly gitCommit: string | null; readonly diffHash: string | null };
  readonly approvals: readonly { readonly approvalId: string; readonly approver: string; readonly bindingHash: string; readonly decidedAt: string }[];
  readonly evidence: { readonly ledgerEventIds: readonly EventEnvelope['eventId'][]; readonly ledgerHeadHash: string | null; readonly signatureVerified: boolean };
  readonly limitations: readonly string[];
}
