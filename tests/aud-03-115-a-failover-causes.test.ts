import { it, expect } from 'vitest';
import { failoverDecision, causeFromProviderError, type FailoverCause } from '../server/failover-causes';

// Spec file 03 row 249 (AUD-03-115), slice A: quota, capacity, network, timeout, auth and empty answers fail over to the next
// untried backup model. A severe safety policy refusal bypasses failover, reverts tentative edits within 10 seconds, and halts.
it('each failover-eligible cause moves to the next untried backup model', () => {
  const eligible: FailoverCause[] = ['quota', 'capacity', 'network', 'timeout', 'auth', 'empty'];
  for (const cause of eligible) expect(failoverDecision(cause)).toEqual({ failover: true, revertWithinMs: null, halt: false });
});

it('a severe safety refusal bypasses failover, reverts tentative edits within 10 seconds, and halts', () => {
  expect(failoverDecision('safety')).toEqual({ failover: false, revertWithinMs: 10_000, halt: true });
});

it('an unclassified failure does not fail over', () => {
  expect(failoverDecision('other')).toEqual({ failover: false, revertWithinMs: null, halt: false });
});

it('maps the provider error reasons and transport error codes to causes', () => {
  expect(causeFromProviderError({ reason: 'rate_limited' })).toBe('quota');
  expect(causeFromProviderError({ reason: 'unavailable' })).toBe('capacity');
  expect(causeFromProviderError({ reason: 'auth' })).toBe('auth');
  expect(causeFromProviderError({ code: 'ETIMEDOUT' })).toBe('timeout');
  expect(causeFromProviderError({ code: 'ECONNRESET' })).toBe('network');
  expect(causeFromProviderError({ code: 'ENOTFOUND' })).toBe('network');
  expect(causeFromProviderError({ reason: 'other' })).toBe('other');
});
