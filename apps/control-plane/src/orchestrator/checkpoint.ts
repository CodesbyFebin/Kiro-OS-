export function notImplemented(): never {
  throw new Error('NOT_IMPLEMENTED: checkpointing requires durable task-attempt and runtime snapshot semantics');
}
