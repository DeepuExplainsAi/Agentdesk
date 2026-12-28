import { it, expect } from 'vitest';
import { teachingWithinLimits, TEACH_DURATION_LIMIT_MS } from '../server/browser-teaching';

// AUD-01-024-A: a demonstration recording stops at 200 user actions or 600 seconds, whichever comes first.
it('names the 600 second limit and allows a session inside both limits', () => {
  expect(TEACH_DURATION_LIMIT_MS).toBe(600_000);
  expect(teachingWithinLimits({ actions: 199, elapsedMs: 599_999 })).toBe(true);
});

it('stops a session at 200 actions or at 600 seconds', () => {
  expect(teachingWithinLimits({ actions: 200, elapsedMs: 1_000 })).toBe(false);
  expect(teachingWithinLimits({ actions: 1, elapsedMs: 600_000 })).toBe(false);
});
