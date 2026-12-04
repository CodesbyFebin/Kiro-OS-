/**
 * ACP is a protocol. Transport is adapter metadata and is not part of the
 * generic ACP capability object. Pin protocol schemas per adapter version.
 * Kiro-specific extensions are namespaced separately from ACP fields.
 */
export type TransportKind = 'stdio' | 'websocket' | 'worker' | 'sse';
export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | readonly JsonValue[] | { readonly [key: string]: JsonValue };
export type JsonObject = { readonly [key: string]: JsonValue };

export interface AcpImplementationInfo {
  readonly name: string;
  readonly version: string;
  readonly title?: string;
}

/** Preserve the version-specific wire payload; do not pretend this is the full ACP schema. */
export interface AcpInitializeResult {
  readonly protocolVersion: number;
  readonly capabilities?: JsonObject;
  readonly info: AcpImplementationInfo;
  readonly authMethods?: readonly JsonValue[];
}

export type StandardAcpCapabilityName =
  | 'session.load' | 'session.resume' | 'session.close' | 'session.list'
  | 'prompt.image' | 'prompt.audio' | 'prompt.embeddedContext'
  | 'mcp.http' | 'mcp.sse';

export interface HarnessCapabilitySnapshot {
  readonly protocolVersion: number;
  readonly transport: TransportKind;
  readonly implementation: AcpImplementationInfo;
  /** Derived by a parser pinned to this protocol version; absent means unavailable. */
  readonly declaredCapabilities: readonly StandardAcpCapabilityName[];
  readonly rawCapabilities: JsonObject;
  readonly observedAt: string;
  readonly adapterVersion: string;
}

/** Kiro OS extension data; never advertise these as standardized ACP fields. */
export interface KiroExtensionSnapshot {
  readonly specs: boolean;
  readonly steering: boolean;
  readonly hooks: boolean;
  readonly powers: boolean;
}

export type KiroCapabilityName = 'kiro.specs' | 'kiro.steering' | 'kiro.hooks' | 'kiro.powers';
export type CapabilityName = StandardAcpCapabilityName | KiroCapabilityName;

export class CapabilityUnavailableError extends Error {
  readonly code = 'CAPABILITY_UNAVAILABLE' as const;
  constructor(readonly capability: CapabilityName) {
    super(`Harness did not declare capability "${capability}" during initialize()`);
    this.name = 'CapabilityUnavailableError';
  }
}

export function hasDeclaredCapability(snapshot: HarnessCapabilitySnapshot, name: CapabilityName, kiro?: KiroExtensionSnapshot): boolean {
  if (name.startsWith('kiro.')) {
    if (!kiro) return false;
    const key = name.slice(5) as keyof KiroExtensionSnapshot;
    return kiro[key] === true;
  }
  return snapshot.declaredCapabilities.includes(name as StandardAcpCapabilityName);
}

export function assertCapability(snapshot: HarnessCapabilitySnapshot, name: CapabilityName, kiro?: KiroExtensionSnapshot): void {
  if (!hasDeclaredCapability(snapshot, name, kiro)) throw new CapabilityUnavailableError(name);
}
