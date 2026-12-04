export function notImplemented(): never {
  throw new Error('NOT_IMPLEMENTED: ledger writer requires PostgreSQL transaction and per-workspace head locking');
}
