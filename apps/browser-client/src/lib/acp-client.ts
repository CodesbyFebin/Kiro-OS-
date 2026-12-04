import type { HarnessCapabilitySnapshot } from '@kiro-os/shared-contracts';
export async function initializeAcpClient(): Promise<HarnessCapabilitySnapshot> {
  throw new Error('NOT_IMPLEMENTED: ACP client requires a selected harness, transport adapter, and pinned protocol schema');
}
