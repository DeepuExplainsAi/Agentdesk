import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { causeOfError, failoverDecision } from '../server/failover-causes';

// Spec file 03 row 249 (AUD-03-115-D): a timeout is a failover-eligible turn failure. The provider stream runs under
// AbortSignal.timeout, which aborts with a TimeoutError that carries no transport code, so the classifier must read its name.
const timeoutError = () => Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });

it('classifies an AbortSignal timeout as the timeout cause', () => {
  expect(causeOfError(timeoutError())).toBe('timeout');
});

it('a timeout fails over', () => {
  expect(failoverDecision(causeOfError(timeoutError()))).toEqual({ failover: true, revertWithinMs: null, halt: false });
});

it('an ordinary error with no timeout name is still not failover-eligible', () => {
  expect(causeOfError(new Error('Something else broke'))).toBe('other');
});

it('the provider stream keeps its AbortSignal timeout, so a stalled stream raises the timeout error', () => {
  const source = readFileSync(new URL('../server/providers.ts', import.meta.url), 'utf8');
  expect(source).toContain('AbortSignal.timeout(120000)');
});
