import { describe, expect, it } from 'vitest';
import { APPROVAL_TRANSITIONS, RECEIPT_TRANSITIONS, transition } from './state-machines';
import { bindingMatches } from './policy';
import { validateTaskGraph } from './task-graph';

describe('shared contract invariants', () => {
  it('does not permit an approved request to transition again', () => {
    expect(() => transition(APPROVAL_TRANSITIONS, 'APPROVED', 'PENDING')).toThrow();
  });
  it('does not allow verification to be skipped', () => {
    expect(() => transition(RECEIPT_TRANSITIONS, 'SEALED', 'VERIFIED')).toThrow();
  });
  it('binds approval to principal, workspace, capability, params and expiry', () => {
    const binding = { approvalId:'a', workspaceId:'w1', principal:'u1', principalType:'user', capability:'fs.write' as const, paramsHash:'h1', requestedAt:'2026-12-03T00:00:00Z', expiresAt:'2026-12-03T01:00:00Z', nonce:'n1' };
    expect(bindingMatches(binding, { workspaceId:'w1', principal:'u1', principalType:'user', capability:'fs.write', paramsHash:'h1', now:'2026-12-03T00:30:00Z' })).toBe(true);
    expect(bindingMatches(binding, { workspaceId:'w2', principal:'u1', principalType:'user', capability:'fs.write', paramsHash:'h1', now:'2026-12-03T00:30:00Z' })).toBe(false);
  });
  it('rejects task dependency cycles', () => {
    const result = validateTaskGraph({ nodes:[{ id:'a', title:'A', specRef:'s', dependsOn:['b'] }, { id:'b', title:'B', specRef:'s', dependsOn:['a'] }] });
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes('Cycle'))).toBe(true);
  });
});
