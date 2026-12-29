import { it, expect } from 'vitest';
import { causeOfError } from '../server/failover-causes';
import { httpFailureKind } from '../server/http-failure-kinds';

// AUD-04-034-A: HTTP status families. 408 and 504 are timeouts (failover-eligible); 502 stays a capacity failure. The
// kind table also names 401 (auth), 403 (permission), 410 (model not found), 429 and 503 (rate limit).
it('classifies HTTP 408 and 504 as timeouts in the failover classifier, and 502 as capacity', () => {
  expect(causeOfError(new Error('HTTP 408 Request Timeout'))).toBe('timeout');
  expect(causeOfError(new Error('HTTP 504 Gateway Timeout'))).toBe('timeout');
  expect(causeOfError(new Error('HTTP 502 Bad Gateway'))).toBe('capacity');
});

it('names the HTTP failure kinds from the spec', () => {
  expect(httpFailureKind(401)).toBe('auth-invalid');
  expect(httpFailureKind(403)).toBe('permission');
  expect(httpFailureKind(408)).toBe('timeout');
  expect(httpFailureKind(504)).toBe('timeout');
  expect(httpFailureKind(410)).toBe('model-not-found');
  expect(httpFailureKind(429)).toBe('rate-limit');
  expect(httpFailureKind(503)).toBe('rate-limit');
  expect(httpFailureKind(500)).toBe('provider-unavailable');
  expect(httpFailureKind(200)).toBe('other');
});
