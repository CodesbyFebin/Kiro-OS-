export function notImplemented(): never {
  throw new Error('NOT_IMPLEMENTED: database client requires PostgreSQL driver, pool limits, and migration policy');
}
