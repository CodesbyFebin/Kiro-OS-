export function notImplemented(): never {
  throw new Error('NOT_IMPLEMENTED: optional in-worker harness host is not in MVP and requires a browser-safe harness implementation');
}
