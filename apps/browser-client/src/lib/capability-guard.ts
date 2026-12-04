import { assertCapability, type CapabilityName, type HarnessCapabilitySnapshot, type KiroExtensionSnapshot } from '@kiro-os/shared-contracts';
export function requireHarnessCapability(snapshot: HarnessCapabilitySnapshot, capability: CapabilityName, extensions?: KiroExtensionSnapshot): void {
  assertCapability(snapshot, capability, extensions);
}
