export function notImplemented(): never {
  throw new Error('NOT_IMPLEMENTED: session FSM requires durable persistence and reconnect semantics');
}
