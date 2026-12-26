import { it, expect } from 'vitest';
import { retryAfterMs } from '../shared/retry-after';
import { ProviderCooldown } from '../server/provider-cooldown';

// Spec file 04, row 185 with section 4: a held provider waits the parsed Retry-After delay and is released once it
// has passed. Boundary: still held one millisecond before the end, released at the end.
it('a delta-seconds Retry-After holds the slot for exactly that many milliseconds', () => {
  const cooldown = new ProviderCooldown();
  const now = 1_000_000;
  const wait = retryAfterMs('30', now, () => 0);
  expect(wait).toBe(30000);
  cooldown.hold('provider-a/key-1/0', wait, now);
  expect(cooldown.isHeld('provider-a/key-1/0', now + 29999)).toBe(true);
  expect(cooldown.isHeld('provider-a/key-1/0', now + 30000)).toBe(false);
  expect(cooldown.remaining('provider-a/key-1/0', now + 10000)).toBe(20000);
});

it('a jittered Retry-After holds through the jitter and releases after it', () => {
  const cooldown = new ProviderCooldown();
  const now = 2_000_000;
  const wait = retryAfterMs('30', now, () => 0.999999);
  expect(wait).toBe(30999);
  cooldown.hold('slot', wait, now);
  expect(cooldown.isHeld('slot', now + 30998)).toBe(true);
  expect(cooldown.isHeld('slot', now + 30999)).toBe(false);
});

it('an HTTP-date Retry-After holds until that date', () => {
  const cooldown = new ProviderCooldown();
  const now = Date.UTC(2026, 11, 3, 10, 0, 0);
  const wait = retryAfterMs('Thu, 03 Dec 2026 10:01:00 GMT', now, () => 0);
  expect(wait).toBe(60000);
  cooldown.hold('slot', wait, now);
  expect(cooldown.isHeld('slot', now + 59999)).toBe(true);
  expect(cooldown.isHeld('slot', now + 60000)).toBe(false);
});

it('a missing Retry-After falls back to the exponential hold from 60000 ms', () => {
  const cooldown = new ProviderCooldown();
  const now = 3_000_000;
  expect(retryAfterMs(undefined, now)).toBeUndefined();
  cooldown.hold('slot', undefined, now);
  expect(cooldown.isHeld('slot', now + 59999)).toBe(true);
  expect(cooldown.isHeld('slot', now + 60000)).toBe(false);
});
