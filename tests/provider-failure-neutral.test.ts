import { it, expect } from 'vitest';
import { providerFailure } from '../server/providers';
import { publicMessage } from '../server/public-error';

// A provider's own error body (it can echo a key, a path or a stack) is never public text.
// The stored message is server-authored and carries a reason code instead.
it('a provider error body never reaches the stored message', () => {
  const body = 'invalid key sk-live-ABC123 at /srv/private/provider.ts:42 Bearer eyJhbGciOi';
  const err = providerFailure(500, body);
  expect(err.reason).toBe('unavailable');
  expect(publicMessage(err)).not.toContain('sk-live');
  expect(publicMessage(err)).not.toContain('/srv/private');
  expect(publicMessage(err)).toContain('HTTP 500');
});

it('a 429 keeps the rate-limit reason and the wait advice', () => {
  const err = providerFailure(429, 'quota exceeded for sk-live-XYZ');
  expect(err.reason).toBe('rate_limited');
  expect(publicMessage(err)).not.toContain('sk-live');
  expect(publicMessage(err)).toContain('Wait a minute');
});
