export function notImplemented(): never {
  throw new Error('NOT_IMPLEMENTED: Worker transport requires browser-compatible message framing and auth context');
}
