// AUD-04-034-B: HTTP rate-limit and model-not-found statuses reach the failover causes. 429 is quota, 503 is capacity
// (both failover-eligible). 410 keeps the cause 'other': the spec names a class but no failover rule for it.
import { describe, it, expect } from 'vitest';
import { causeOfError, failoverDecision } from '../server/failover-causes';
import { httpFailureKind } from '../server/http-failure-kinds';

const http = (status: number) => new Error(`HTTP ${status}: provider said no`);

describe('HTTP statuses in failover causes', () => {
  it('429 is a quota failure and fails over', () => {
    expect(causeOfError(http(429))).toBe('quota');
    expect(failoverDecision(causeOfError(http(429))).failover).toBe(true);
  });

  it('503 is a capacity failure and fails over', () => {
    expect(causeOfError(http(503))).toBe('capacity');
    expect(failoverDecision(causeOfError(http(503))).failover).toBe(true);
  });

  it('410 keeps the cause other, with no failover rule in the spec', () => {
    expect(causeOfError(http(410))).toBe('other');
    expect(failoverDecision(causeOfError(http(410))).failover).toBe(false);
  });

  it('the HTTP kind table agrees on the rate-limit and model-not-found classes', () => {
    expect(httpFailureKind(429)).toBe('rate-limit');
    expect(httpFailureKind(503)).toBe('rate-limit');
    expect(httpFailureKind(410)).toBe('model-not-found');
  });
});
