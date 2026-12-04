export function notImplemented(): never {
  throw new Error('NOT_IMPLEMENTED: stdio shim requires child-process lifecycle, framing, redaction, and backpressure review');
}
