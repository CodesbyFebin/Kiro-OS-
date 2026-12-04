export function notImplemented(): never {
  throw new Error('NOT_IMPLEMENTED: verification client requires isolated read-only verifier runtime');
}
