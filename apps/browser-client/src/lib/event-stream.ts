export async function connectEventStream(): Promise<never> {
  throw new Error('NOT_IMPLEMENTED: event stream requires authenticated gateway and durable cursor support');
}
