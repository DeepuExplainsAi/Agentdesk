import { it, expect } from 'vitest';
import { SessionBusyError, isSessionBusyError, runProviderWithBusyRetry } from '../server/session-busy';
import { SESSION_BUSY_MIN_MS } from '../server/transient-recovery';

// Spec file 01 row 82 (AUD-01-082): a provider turn whose session is busy is retried 15 s, 30 s, 60 s, then 120 s.
// The retry only runs before any output has streamed, so a retry never repeats text.
it('a session-busy error is recognised; other errors are not', () => {
  expect(isSessionBusyError(new SessionBusyError('busy'))).toBe(true);
  expect(isSessionBusyError(new Error('busy'))).toBe(false);
  expect(isSessionBusyError(undefined)).toBe(false);
});

it('a busy session is retried with the spec delays until the provider accepts the turn', async () => {
  const delays: number[] = [];
  let calls = 0;
  const op = async () => {
    calls++;
    if (calls <= 2) throw new SessionBusyError('busy');
    return 'ok';
  };
  const result = await runProviderWithBusyRetry(op, {
    sleep: async (ms) => void delays.push(ms),
    streamed: () => false,
    aborted: () => false,
  });
  expect(result).toBe('ok');
  expect(delays).toEqual([SESSION_BUSY_MIN_MS, SESSION_BUSY_MIN_MS * 2]);
});

it('a busy error after output has streamed is not retried, so no text repeats', async () => {
  let calls = 0;
  const op = async () => {
    calls++;
    throw new SessionBusyError('busy');
  };
  await expect(
    runProviderWithBusyRetry(op, { sleep: async () => {}, streamed: () => true, aborted: () => false }),
  ).rejects.toBeInstanceOf(SessionBusyError);
  expect(calls).toBe(1);
});

it('an aborted turn stops retrying a busy session', async () => {
  let calls = 0;
  const op = async () => {
    calls++;
    throw new SessionBusyError('busy');
  };
  await expect(
    runProviderWithBusyRetry(op, { sleep: async () => {}, streamed: () => false, aborted: () => true }),
  ).rejects.toBeInstanceOf(SessionBusyError);
  expect(calls).toBe(1);
});
