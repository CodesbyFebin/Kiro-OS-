import { createHash } from 'node:crypto';
/** Hash utility only; caller must supply versioned canonical serialization. */
export function sha256Hex(canonicalUtf8: string): string {
  return createHash('sha256').update(canonicalUtf8, 'utf8').digest('hex');
}
export function calculateEventHash(canonicalEnvelopeWithoutHash: string, previousEventHash: string | null): string {
  return sha256Hex(`${previousEventHash ?? 'GENESIS'}\n${canonicalEnvelopeWithoutHash}`);
}
