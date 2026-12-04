import { hasDeclaredCapability, type CapabilityName, type HarnessCapabilitySnapshot, type KiroExtensionSnapshot } from '@kiro-os/shared-contracts';
export function capabilityAvailable(snapshot: HarnessCapabilitySnapshot, name: CapabilityName, kiro?: KiroExtensionSnapshot): boolean {
  return hasDeclaredCapability(snapshot, name, kiro);
}
