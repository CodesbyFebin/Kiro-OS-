export type Support = 'stable'|'preview'|'unavailable'|'unknown';
export interface RuntimeCapabilityMatrix {
  readonly runtime: string;
  readonly version: string;
  readonly verifiedAt: string;
  readonly evidenceUrls: readonly string[];
  readonly executionLocation: 'browser-device'|'remote'|'unknown';
  readonly filesystem: { readonly kind: 'posix-virtual'|'native'|'unknown'; readonly persistence: 'indexeddb'|'memory'|'none'|'unknown'; readonly originScoped: boolean|'unknown'; readonly singleTabLock: boolean|'unknown' };
  readonly languages: Readonly<Record<string, Support>>;
  readonly network: { readonly browserFetch: 'cors-constrained'|'unavailable'|'unknown'; readonly rawTcp: 'requires-edge'|'unavailable'|'unknown'; readonly egressAllowlist: boolean|'unknown'; readonly inboundPortals: boolean|'unknown' };
  readonly processes: { readonly concurrency: 'parallel-workers'|'single'|'unknown'; readonly pty: boolean|'unknown'; readonly signals: 'partial'|'full'|'none'|'unknown' };
  readonly notSupported: readonly string[];
  readonly unknowns: readonly string[];
}

export const BROWSERPOD_MATRIX_V1: RuntimeCapabilityMatrix = {
  runtime: 'BrowserPod', version: '4.3.1 (documentation snapshot)', verifiedAt: '2026-12-03',
  evidenceUrls: ['https://browserpod.io/docs/overview','https://browserpod.io/docs/understanding-browserpod/filesystem','https://browserpod.io/docs/reference/BrowserPod'],
  executionLocation: 'browser-device',
  filesystem: { kind: 'posix-virtual', persistence: 'indexeddb', originScoped: true, singleTabLock: 'unknown' },
  languages: { node: 'stable', rust: 'stable', cpp: 'stable', python: 'preview', go: 'unknown', ruby: 'unknown' },
  network: { browserFetch: 'cors-constrained', rawTcp: 'requires-edge', egressAllowlist: true, inboundPortals: true },
  processes: { concurrency: 'parallel-workers', pty: 'unknown', signals: 'unknown' },
  notSupported: ['prebuilt native npm binaries requiring unsupported native execution', 'unrestricted TCP without BrowserPod Edge'],
  unknowns: ['PTY semantics for pinned SDK', 'signal delivery semantics', 'maximum simultaneous mounts', 'single-tab storage lock behavior', 'long-running/headless service suitability for this product'],
} as const;
