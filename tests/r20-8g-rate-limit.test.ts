import { it, expect } from 'vitest';
import { providerFailure, providerHttpMessage } from '../server/providers';

it('a 429 names a rate limit and the next step, not a key problem', () => {
  const message = providerHttpMessage(429);
  expect(message).toMatch(/rate limit/i);
  expect(message).toMatch(/try again/i);
  expect(message).not.toMatch(/check its key/i);
  // The message no longer carries the status code; failover matches the reason code instead.
  expect(message).not.toMatch(/HTTP/);
  expect(providerFailure(429, '').reason).toBe('rate_limited');
});

it('an authorisation failure still points at the key', () => {
  expect(providerHttpMessage(401)).toMatch(/key/i);
});

it('a server error says the provider is unavailable and to try again', () => {
  expect(providerHttpMessage(503)).toMatch(/unavailable/i);
  expect(providerHttpMessage(503)).toMatch(/try again/i);
});
