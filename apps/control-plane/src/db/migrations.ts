export function notImplemented(): never {
  throw new Error('NOT_IMPLEMENTED: migration runner requires selected PostgreSQL migration library and deployment controls');
}
