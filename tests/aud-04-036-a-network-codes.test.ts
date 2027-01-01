import { it, expect } from 'vitest';
import { causeFromProviderError, causeOfError } from '../server/failover-causes';

// Spec file 04 row (AUD-04-036), slice A: host or network unreachable (EHOSTUNREACH, ENETUNREACH) and socket hang-up are
// network failures, like the reset, DNS retry, not-found and refused codes already mapped.
it('host and network unreachable codes are network failures', () => {
  expect(causeFromProviderError({ code: 'EHOSTUNREACH' })).toBe('network');
  expect(causeFromProviderError({ code: 'ENETUNREACH' })).toBe('network');
  expect(causeOfError(Object.assign(new Error('connect failed'), { code: 'ENETUNREACH' }))).toBe('network');
});

it('a socket hang-up is a network failure', () => {
  expect(causeOfError(new Error('socket hang up'))).toBe('network');
});

it('an unrelated error keeps its other cause', () => {
  expect(causeOfError(new Error('something else entirely'))).not.toBe('network');
});
