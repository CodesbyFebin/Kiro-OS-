export type SessionState = 'CREATED'|'INITIALIZING'|'READY'|'ACTIVE'|'SUSPENDED'|'CLOSED'|'INIT_FAILED'|'TERMINATED_WITH_ERROR';
export type TaskState = 'PENDING'|'PLANNED'|'RUNNING'|'BLOCKED'|'VERIFYING'|'COMPLETED'|'FAILED'|'CANCELLED'|'RECOVERING';
export type ApprovalState = 'REQUESTED'|'EVALUATING'|'PENDING'|'APPROVED'|'DENIED'|'EXPIRED';
export type ReceiptState = 'COLLECTING'|'SEALED'|'VERIFYING'|'VERIFIED'|'ATTESTED'|'REJECTED';

export const SESSION_TRANSITIONS: Readonly<Record<SessionState, readonly SessionState[]>> = {
  CREATED:['INITIALIZING','CLOSED'], INITIALIZING:['READY','INIT_FAILED'], READY:['ACTIVE','CLOSED'],
  ACTIVE:['SUSPENDED','CLOSED','TERMINATED_WITH_ERROR'], SUSPENDED:['ACTIVE','CLOSED'],
  INIT_FAILED:['CLOSED'], TERMINATED_WITH_ERROR:['CLOSED'], CLOSED:[],
};
export const TASK_TRANSITIONS: Readonly<Record<TaskState, readonly TaskState[]>> = {
  PENDING:['PLANNED','CANCELLED'], PLANNED:['RUNNING','CANCELLED'], RUNNING:['BLOCKED','VERIFYING','FAILED','CANCELLED','RECOVERING'],
  BLOCKED:['RUNNING','FAILED','CANCELLED','RECOVERING'], VERIFYING:['COMPLETED','FAILED','RECOVERING'],
  RECOVERING:['RUNNING','FAILED','CANCELLED'], COMPLETED:[], FAILED:[], CANCELLED:[],
};
export const APPROVAL_TRANSITIONS: Readonly<Record<ApprovalState, readonly ApprovalState[]>> = {
  REQUESTED:['EVALUATING','EXPIRED'], EVALUATING:['PENDING','DENIED','EXPIRED'],
  PENDING:['APPROVED','DENIED','EXPIRED'], APPROVED:[], DENIED:[], EXPIRED:[],
};
export const RECEIPT_TRANSITIONS: Readonly<Record<ReceiptState, readonly ReceiptState[]>> = {
  COLLECTING:['SEALED','REJECTED'], SEALED:['VERIFYING','REJECTED'],
  VERIFYING:['VERIFIED','REJECTED'], VERIFIED:['ATTESTED'], ATTESTED:[], REJECTED:[],
};

export class IllegalTransitionError extends Error {
  readonly code = 'ILLEGAL_TRANSITION' as const;
  constructor(from: string, to: string) { super(`Illegal transition ${from} -> ${to}`); this.name = 'IllegalTransitionError'; }
}
export function canTransition<T extends string>(table: Readonly<Record<T, readonly T[]>>, from: T, to: T): boolean {
  return table[from].includes(to);
}
export function transition<T extends string>(table: Readonly<Record<T, readonly T[]>>, from: T, to: T): T {
  if (!canTransition(table, from, to)) throw new IllegalTransitionError(from, to);
  return to;
}

// Semantic guards: state transitions do not imply the adjacent claims.
export const RECEIPT_SEMANTICS = {
  approvedMeansExecuted: false,
  completedMeansVerified: false,
  verifiedMeansSigned: false,
  attestedMeansMathematicallyProven: false,
} as const;
