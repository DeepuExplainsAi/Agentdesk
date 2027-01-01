import { it, expect } from 'vitest';
import { ProviderCooldown, COOLDOWN_MIN_MS, COOLDOWN_MAX_MS } from '../server/provider-cooldown';

// Spec file 04, section 185 (Connection Pool and Adaptive Throttling): a provider rate-limit or throttle
// refusal starts an account cooldown. Without a server-given delay the cooldown doubles from 60,000 ms
// up to 900,000 ms. A parsed Retry-After delay is the cooldown start.
it('uses the spec bounds', () => {
  expect(COOLDOWN_MIN_MS).toBe(60000);
  expect(COOLDOWN_MAX_MS).toBe(900000);
});

it('holds a slot for the parsed Retry-After delay and releases it after', () => {
  const cooldown = new ProviderCooldown();
  cooldown.hold('p1:pool:0', 5000, 0);
  expect(cooldown.isHeld('p1:pool:0', 4999)).toBe(true);
  expect(cooldown.isHeld('p1:pool:0', 5000)).toBe(false);
  expect(cooldown.remaining('p1:pool:0', 1000)).toBe(4000);
});

it('doubles the cooldown from 60,000 ms without a server delay, capped at 900,000 ms', () => {
  const cooldown = new ProviderCooldown();
  const waits: number[] = [];
  for (let i = 0; i < 6; i++) {
    const until = cooldown.hold('p2:pool:0', undefined, 0);
    waits.push(until);
  }
  expect(waits).toEqual([60000, 120000, 240000, 480000, 900000, 900000]);
});

it('keeps slots independent', () => {
  const cooldown = new ProviderCooldown();
  cooldown.hold('p3:pool:0', 10000, 0);
  expect(cooldown.isHeld('p3:pool:1', 1)).toBe(false);
});

it('clears the hold and the strike count on release', () => {
  const cooldown = new ProviderCooldown();
  cooldown.hold('p4:pool:0', undefined, 0);
  cooldown.hold('p4:pool:0', undefined, 0);
  cooldown.release('p4:pool:0');
  expect(cooldown.isHeld('p4:pool:0', 0)).toBe(false);
  expect(cooldown.hold('p4:pool:0', undefined, 0)).toBe(60000);
});
