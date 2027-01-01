import { it, expect } from 'vitest';
import { throttleNoticesFor } from '../server/mail-pool-policy';

// Spec file 04, row 185: a throttle rejection gives a notice to every waiting caller, with the retry delay.
it('gives each waiter one throttle notice with the retry delay', () => {
  expect(throttleNoticesFor(['w1', 'w2'], 30000)).toEqual([
    { waiterId: 'w1', code: 'throttled', retryAfterMs: 30000 },
    { waiterId: 'w2', code: 'throttled', retryAfterMs: 30000 },
  ]);
});

it('returns no notices when nobody is waiting', () => {
  expect(throttleNoticesFor([], 30000)).toEqual([]);
});

it('refuses a negative retry delay', () => {
  expect(() => throttleNoticesFor(['w1'], -1)).toThrow(/retry/i);
});
