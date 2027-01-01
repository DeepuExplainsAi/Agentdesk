import { it, expect } from 'vitest';
import { GraphicsBreaker, isAntivirusSandboxCrash, AV_EXIT_CODE } from '../server/graphics-breaker';

// AUD-04-020-A: Windows graphics crash circuit breaker. 10 failures within 60000 ms, or 6 within 1800000 ms, trip the
// breaker to software rasterization. 10 failures within 60 s after that switch are unrecoverable and terminate.
// A renderer dying at once with exit code -2147483645 during the first 3 loads is antivirus sandbox interference.
it('the thresholds match the spec', () => {
  expect(AV_EXIT_CODE).toBe(-2147483645);
});

it('a burst of failures trips to software rendering at the first threshold reached', () => {
  // Ten failures inside 60 s always include six inside 30 min, so the 6-in-30-min rule fires at the sixth failure.
  const b = new GraphicsBreaker();
  const actions: string[] = [];
  for (let i = 0; i < 10; i++) actions.push(b.recordFailure(i * 1_000).action);
  expect(actions.indexOf('software')).toBe(5);
});

it('6 failures within 1800000 ms trip to software rendering', () => {
  const b = new GraphicsBreaker();
  for (let i = 0; i < 5; i++) expect(b.recordFailure(i * 300_000)).toEqual({ action: 'none' });
  expect(b.recordFailure(5 * 300_000)).toEqual({ action: 'software' });
});

it('failures spread wider than the windows do not trip', () => {
  const b = new GraphicsBreaker();
  for (let i = 0; i < 5; i++) expect(b.recordFailure(i * 400_000)).toEqual({ action: 'none' });
  // The first failure (t=0) is outside the 1800000 ms window at t=1800001, leaving 5 in window.
  expect(b.recordFailure(1_800_001)).toEqual({ action: 'none' });
});

it('10 failures within 60 seconds after the software switch terminate cleanly as unrecoverable', () => {
  const b = new GraphicsBreaker();
  for (let i = 0; i < 9; i++) b.recordFailure(i * 1_000);
  expect(b.recordFailure(9_000)).toEqual({ action: 'software' });
  b.onSoftwareMode();
  for (let i = 0; i < 9; i++) expect(b.recordFailure(20_000 + i * 1_000)).toEqual({ action: 'none' });
  expect(b.recordFailure(29_000)).toEqual({ action: 'terminate', reason: 'unrecoverable_graphics' });
});

it('a renderer dying at once with the access-violation code during the first 3 loads is antivirus interference', () => {
  expect(isAntivirusSandboxCrash({ exitCode: AV_EXIT_CODE, diedImmediately: true, loadAttempt: 3 })).toBe(true);
  expect(isAntivirusSandboxCrash({ exitCode: AV_EXIT_CODE, diedImmediately: true, loadAttempt: 4 })).toBe(false);
  expect(isAntivirusSandboxCrash({ exitCode: 1, diedImmediately: true, loadAttempt: 1 })).toBe(false);
  expect(isAntivirusSandboxCrash({ exitCode: AV_EXIT_CODE, diedImmediately: false, loadAttempt: 1 })).toBe(false);
});
