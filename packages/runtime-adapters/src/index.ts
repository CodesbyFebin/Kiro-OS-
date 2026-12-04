export interface ExecutionResult {
  readonly exitCode: number | null;
  readonly stdoutHash: string | null;
  readonly stderrHash: string | null;
  readonly runtimeId: string;
  readonly completedAt: string;
}

export interface ExecutionRuntime {
  readonly adapterId: string;
  probeCapabilities(): Promise<unknown>;
  spawn(request: { readonly command: string; readonly args: readonly string[]; readonly cwd: string; readonly envHandles: readonly string[] }): Promise<{ readonly processId: string; readonly runtimeId: string }>;
  readFile(path: string): Promise<Uint8Array>;
  writeFile(path: string, content: Uint8Array): Promise<void>;
  exposePort(port: number): Promise<string>;
  wait(processId: string): Promise<ExecutionResult>;
  terminate(processId: string): Promise<{ readonly sideEffects: 'known' | 'unknown' }>;
}

export function createRuntimeAdapter(): never {
  throw new Error('NOT_IMPLEMENTED: select and implement a BrowserPod runtime adapter with runtime-boundary policy enforcement');
}
