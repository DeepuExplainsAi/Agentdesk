import { it, expect } from 'vitest';
import { providerExitReason } from '../server/provider-exit';

// Spec file 04 row (AUD-04-043), slice A: a provider CLI that dies unexpectedly is a distinct provider-exited reason. Broken
// pipe (EPIPE) is one; an unexpected child exit with a non-zero code or a signal is another. An expected stop (the app asked
// it to stop) is not an exit failure.
it('a broken pipe is provider-exited', () => {
  expect(providerExitReason({ code: 'EPIPE', exitCode: null, signal: null, expected: false })).toBe('provider-exited');
});

it('an unexpected non-zero exit or a signal is provider-exited', () => {
  expect(providerExitReason({ exitCode: 1, signal: null, expected: false })).toBe('provider-exited');
  expect(providerExitReason({ exitCode: null, signal: 'SIGKILL', expected: false })).toBe('provider-exited');
});

it('a clean exit or an expected stop is not an exit failure', () => {
  expect(providerExitReason({ exitCode: 0, signal: null, expected: false })).toBeNull();
  expect(providerExitReason({ exitCode: 1, signal: null, expected: true })).toBeNull();
  expect(providerExitReason({ exitCode: null, signal: 'SIGTERM', expected: true })).toBeNull();
});
