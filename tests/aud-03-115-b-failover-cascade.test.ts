import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { causeOfError, failoverDecision } from '../server/failover-causes';

// Spec file 03 row 249 (AUD-03-115), slice B: the backup cascade in providers.ts decides failover through the classifier. For the
// failures it handled before, the decision is unchanged: 429 is quota, 401 and 403 are auth, 5xx is capacity, a network refusal
// is network, and anything else is not failover-eligible.
const errorLike = (fields: Record<string, unknown>) => Object.assign(new Error(String(fields.message ?? 'x')), fields);

it('maps a refusal status in the message to its failover cause', () => {
  expect(causeOfError(new Error('HTTP 429 from the provider'))).toBe('quota');
  expect(causeOfError(new Error('HTTP 401 rejected'))).toBe('auth');
  expect(causeOfError(new Error('HTTP 403 forbidden'))).toBe('auth');
  expect(causeOfError(new Error('HTTP 503 unavailable'))).toBe('capacity');
  expect(causeOfError(new Error('Provider could not be reached'))).toBe('network');
});

it('uses the provider error reason and transport code first, then the message', () => {
  expect(causeOfError(errorLike({ reason: 'rate_limited' }))).toBe('quota');
  expect(causeOfError(errorLike({ reason: 'unavailable', message: 'HTTP 418' }))).toBe('capacity');
  expect(causeOfError(errorLike({ code: 'ETIMEDOUT' }))).toBe('timeout');
  expect(causeOfError(new Error('Something else broke'))).toBe('other');
  expect(causeOfError(errorLike({ reason: 'other', message: 'HTTP 404 not found' }))).toBe('other');
});

it('the eligible failures fail over and an unclassified one does not', () => {
  expect(failoverDecision(causeOfError(new Error('HTTP 429')))).toEqual({ failover: true, revertWithinMs: null, halt: false });
  expect(failoverDecision(causeOfError(new Error('boom')))).toEqual({ failover: false, revertWithinMs: null, halt: false });
});

it('the backup cascade in providers.ts decides failover through the classifier', () => {
  const source = readFileSync(new URL('../server/providers.ts', import.meta.url), 'utf8');
  expect(source).toContain("import { causeOfError, emptyAnswerError, failoverDecision } from './failover-causes';");
  expect(source).toContain('if (signal.aborted || emitted || !failoverDecision(causeOfError(e)).failover) throw e;');
  expect(source).not.toMatch(/HTTP \(429\|5/);
});
