import { describe, it, expect } from 'vitest';
import { isUsageLimitMessage } from '../server/usage-limit-message';

// Spec file 04 row 033: explicit plan spend, weekly, session, or rolling window limit messages activate the gate.
describe('AUD-04-033-B usage limit message classification', () => {
  it('activates the gate on explicit plan spend, weekly, session and rolling window limits', () => {
    expect(isUsageLimitMessage('You have reached your plan spend limit for this month.')).toBe(true);
    expect(isUsageLimitMessage('Weekly usage limit reached. Try again later.')).toBe(true);
    expect(isUsageLimitMessage('Session limit reached')).toBe(true);
    expect(isUsageLimitMessage('Rolling window usage limit exceeded')).toBe(true);
  });

  it('does not activate on unrelated errors', () => {
    expect(isUsageLimitMessage('Invalid API key')).toBe(false);
    expect(isUsageLimitMessage('Server temporarily overloaded')).toBe(false);
  });
});
