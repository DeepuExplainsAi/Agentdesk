import { it, expect } from 'vitest';
import { LoopGuard, LOOP_GUARD_TTL_MS, LOOP_GUARD_CAPACITY } from '../server/phone-link-guard';

// Spec file 00 row 664 (AUD-00-245), slice C: loop-prevention guard for the phone-linked bridge. A message the bridge sent
// comes back as an echo; the guard remembers sent message ids for a time window (10 minutes) and a bounded count (1,000),
// and reports an echo so it is not relayed again.
it('a message the bridge sent is recognised as its own echo inside the window', () => {
  const guard = new LoopGuard();
  guard.remember('m-1', 1000);
  expect(guard.isOwnEcho('m-1', 1000 + LOOP_GUARD_TTL_MS - 1)).toBe(true);
  expect(guard.isOwnEcho('m-2', 1000)).toBe(false);
});

it('an echo is no longer recognised after the window closes', () => {
  const guard = new LoopGuard();
  guard.remember('m-1', 1000);
  expect(guard.isOwnEcho('m-1', 1000 + LOOP_GUARD_TTL_MS)).toBe(false);
});

it('the guard holds at most 1,000 ids and drops the oldest first', () => {
  expect(LOOP_GUARD_TTL_MS).toBe(10 * 60_000);
  expect(LOOP_GUARD_CAPACITY).toBe(1000);
  const guard = new LoopGuard();
  for (let i = 0; i <= LOOP_GUARD_CAPACITY; i++) guard.remember('m-' + i, 0);
  expect(guard.size()).toBe(LOOP_GUARD_CAPACITY);
  expect(guard.isOwnEcho('m-0', 0)).toBe(false);
  expect(guard.isOwnEcho('m-' + LOOP_GUARD_CAPACITY, 0)).toBe(true);
});

it('an empty message id is refused', () => {
  const guard = new LoopGuard();
  expect(() => guard.remember('', 0)).toThrow(/message id/i);
  expect(guard.isOwnEcho('', 0)).toBe(false);
});
