export function notImplemented(): never {
  throw new Error('NOT_IMPLEMENTED: BrowserPod runtime adapter requires pinned SDK integration, probe, lifecycle, and authorization checks');
}
