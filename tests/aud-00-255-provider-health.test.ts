import { it, expect } from 'vitest';
import { isStalled, isIdleReclaimable } from '../server/provider-health';

// Spec file 00, row 255 (Provider Runtime Supervisor & Idle Process Reclaimer): stall and idle decisions.
// The spec gives no numeric turn stall deadline or idle interval for provider processes, so both
// deadlines are required parameters; wiring them needs those values (open question in task_plan.md).
it('marks a provider stalled only past its deadline since the last progress event', () => {
  expect(isStalled({ lastProgressAt: 1000, now: 1999, deadlineMs: 1000 })).toBe(false);
  expect(isStalled({ lastProgressAt: 1000, now: 2000, deadlineMs: 1000 })).toBe(false);
  expect(isStalled({ lastProgressAt: 1000, now: 2001, deadlineMs: 1000 })).toBe(true);
});

it('reclaims an idle process only when it is not busy and idle past the interval', () => {
  expect(isIdleReclaimable({ lastUsedAt: 0, now: 500, idleMs: 1000, busy: false })).toBe(false);
  expect(isIdleReclaimable({ lastUsedAt: 0, now: 1001, idleMs: 1000, busy: false })).toBe(true);
  expect(isIdleReclaimable({ lastUsedAt: 0, now: 1001, idleMs: 1000, busy: true })).toBe(false);
});

it('refuses a deadline or interval that is not a positive number', () => {
  expect(() => isStalled({ lastProgressAt: 0, now: 1, deadlineMs: 0 })).toThrow(/positive/i);
  expect(() => isIdleReclaimable({ lastUsedAt: 0, now: 1, idleMs: -5, busy: false })).toThrow(/positive/i);
});
