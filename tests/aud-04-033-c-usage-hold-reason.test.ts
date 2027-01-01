// AUD-04-033-C: a usage-limit message on a provider error activates the usage gate. With a reset delay the hold is known;
// without one it is missing-reset. Other messages give no hold. The provider error path calls this helper.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { usageHoldReason } from '../server/usage-limit-message';

describe('usage hold reason', () => {
  it('holds until the reset time when the message is a usage limit and a reset delay is known', () => {
    expect(usageHoldReason('You have reached your weekly limit', 3_600_000, 1_000)).toEqual({
      kind: 'known-reset',
      resetAt: 3_601_000,
    });
  });

  it('holds with a missing reset when no delay is known', () => {
    expect(usageHoldReason('session limit reached', undefined, 0)).toEqual({ kind: 'missing-reset' });
  });

  it('gives no hold for an ordinary error', () => {
    expect(usageHoldReason('internal server hiccup', 5_000, 0)).toBeNull();
  });

  it('is called from the provider error path', () => {
    const src = readFileSync(join(process.cwd(), 'server/providers.ts'), 'utf8');
    expect(src).toMatch(/usageHoldReason\(/);
  });
});
