import { describe, it, expect } from 'vitest';
import { PLANE_CONTRACTS } from '../../packages/shared-contracts/src/planes';

describe('Architecture matrix', () => {
  it('defines exactly seven uniquely-owned planes', () => {
    expect(PLANE_CONTRACTS).toHaveLength(7);
    expect(new Set(PLANE_CONTRACTS.map((plane) => plane.id)).size).toBe(7);
    for (const plane of PLANE_CONTRACTS) expect(plane.owns.length).toBeGreaterThan(0);
  });
});
