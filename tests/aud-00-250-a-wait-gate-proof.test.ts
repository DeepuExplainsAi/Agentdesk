import { describe, it, expect } from 'vitest';
import { holdUntil, nextBackupModel, backupCandidates } from '../server/provider-holds';

// Spec file 00 row 250: a known reset parks the wait until reset plus the 30 s grace; a failed model promotes the next
// backup model. Proof test over server/provider-holds.ts; it passed on the first run.
describe('AUD-00-250-A usage-limit wait gate proof', () => {
  it('parks an agent wait until the reset timestamp plus the 30 s grace', () => {
    expect(holdUntil({ kind: 'known-reset', resetAt: 1_000_000 }, 500_000)).toBe(1_030_000);
  });

  it('promotes the next backup model the delivery has not tried and that is not blocked', () => {
    expect(nextBackupModel(['m1', 'm2', 'm3'], new Set(['m2']), new Set(['m1']))).toBe('m3');
    expect(nextBackupModel(['m1'], new Set(), new Set(['m1']))).toBeNull();
  });

  it('uses the same provider next models when no backup is configured', () => {
    const out = backupCandidates({ provider: 'p', model: 'a' }, [], ['a', 'b', 'c']);
    expect(out.map((c) => c.model)).toEqual(['a', 'b', 'c']);
  });
});
