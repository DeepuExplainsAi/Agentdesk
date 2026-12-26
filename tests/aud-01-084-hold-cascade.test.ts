import { it, expect } from 'vitest';
import { holdUntil, nextBackupModel, HOLD_TIMES } from '../server/provider-holds';

// Spec file 01 row 84 (AUD-01-084): provider-account-model holds: a known reset waits until the reset plus 30 s;
// an unknown reset polls usage every 15 minutes; a transient failure holds 10 minutes; repeated credential failures
// back off up to 60 minutes. Failover goes to the next untried, unblocked backup model in order.
const MIN = 60000;
it('the hold times match the spec', () => {
  expect(HOLD_TIMES).toEqual({ resetGraceMs: 30000, pollMs: 15 * MIN, transientMs: 10 * MIN, credentialCapMs: 60 * MIN });
});

it('a known reset holds until the reset time plus 30 seconds', () => {
  expect(holdUntil({ kind: 'known-reset', resetAt: 5 * MIN }, 0)).toBe(5 * MIN + 30000);
});

it('an unknown reset holds for one usage poll, 15 minutes', () => {
  expect(holdUntil({ kind: 'unknown' }, 1000)).toBe(1000 + 15 * MIN);
});

it('a transient failure holds 10 minutes; repeated credential failures back off to at most 60 minutes', () => {
  expect(holdUntil({ kind: 'transient' }, 0)).toBe(10 * MIN);
  expect([1, 2, 3, 4, 9].map((n) => holdUntil({ kind: 'credential', repeats: n }, 0))).toEqual([
    10 * MIN,
    20 * MIN,
    40 * MIN,
    60 * MIN,
    60 * MIN,
  ]);
});

it('failover picks the first backup model that is neither blocked nor already tried', () => {
  const order = ['primary', 'b1', 'b2', 'b3'];
  expect(nextBackupModel(order, new Set(['b1']), new Set(['primary']))).toBe('b2');
  expect(nextBackupModel(order, new Set(['b1', 'b2', 'b3']), new Set(['primary']))).toBeNull();
});
