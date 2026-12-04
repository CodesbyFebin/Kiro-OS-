import { createHash } from 'node:crypto';

/**
 * Deterministic JSON canonicalization for approval parameter binding.
 * Accepts only JSON-compatible data, rejects accessors/cycles/non-finite numbers,
 * and sorts object keys recursively so semantically identical objects hash equally.
 */
export function canonicalJson(value: unknown): string {
  const ancestors = new Set<object>();
  let visitedNodes = 0;

  const visit = (current: unknown, depth = 0): string => {
    visitedNodes += 1;
    if (depth > 64 || visitedNodes > 10_000) throw new TypeError('Approval parameters exceed canonicalization limits');
    if (current === null) return 'null';
    if (typeof current === 'string' || typeof current === 'boolean') return JSON.stringify(current);
    if (typeof current === 'number') {
      if (!Number.isFinite(current)) throw new TypeError('Approval parameters must not contain non-finite numbers');
      return Object.is(current, -0) ? '0' : JSON.stringify(current);
    }
    if (typeof current !== 'object') throw new TypeError(`Unsupported approval parameter type: ${typeof current}`);
    if (ancestors.has(current)) throw new TypeError('Approval parameters must not contain cycles');
    ancestors.add(current);
    try {
      if (Array.isArray(current)) {
        const entries: string[] = [];
        for (let index = 0; index < current.length; index += 1) {
          const descriptor = Object.getOwnPropertyDescriptor(current, String(index));
          if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) {
            throw new TypeError('Approval parameter arrays must be dense data arrays');
          }
          entries.push(visit(descriptor.value, depth + 1));
        }
        const extraKeys = Reflect.ownKeys(current).filter((key) => key !== 'length' && !(typeof key === 'string' && /^(0|[1-9]\d*)$/.test(key) && Number(key) < current.length));
        if (extraKeys.length > 0) throw new TypeError('Approval parameter arrays must not contain extra properties');
        return `[${entries.join(',')}]`;
      }
      const prototype = Object.getPrototypeOf(current);
      if (prototype !== Object.prototype && prototype !== null) {
        throw new TypeError('Approval parameters must contain only plain objects');
      }
      if (Object.getOwnPropertySymbols(current).length > 0) throw new TypeError('Approval parameters must not contain symbol keys');
      const descriptors = Object.getOwnPropertyDescriptors(current);
      const keys = Object.keys(descriptors).sort();
      const entries = keys.map((key) => {
        const descriptor = descriptors[key];
        if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) {
          throw new TypeError(`Approval parameter ${key} must be an enumerable data property`);
        }
        return `${JSON.stringify(key)}:${visit(descriptor.value, depth + 1)}`;
      });
      return `{${entries.join(',')}}`;
    } finally {
      ancestors.delete(current);
    }
  };

  return visit(value);
}

export function hashParameters(params: Record<string, unknown>): string {
  if (params === null || Array.isArray(params) || typeof params !== 'object') {
    throw new TypeError('Approval parameters must be a plain object');
  }
  return createHash('sha256').update(canonicalJson(params), 'utf8').digest('hex');
}
