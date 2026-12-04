export function notImplemented(): never {
  throw new Error('NOT_IMPLEMENTED: event collector requires trusted runtime event sources and schema versioning');
}
