import { it, expect } from 'vitest';
import { retrySessionBusy, retryResumeTimeout } from '../server/transient-retry';
import { RESUME_RETRY_LIMIT } from '../server/transient-recovery';

// Spec file 01 row 82 (AUD-01-082): session-busy errors back off 15 s to 120 s; resume timeouts retry 3 times.
const busy = Object.assign(new Error('busy'), { code: 'SESSION_BUSY' });
const isBusy = (e: unknown) => (e as any)?.code === 'SESSION_BUSY';

it('session-busy retries wait 15 s, 30 s, 60 s, then 120 s, and then return the success', async () => {
  const waits: number[] = [];
  let calls = 0;
  const result = await retrySessionBusy(
    async () => {
      calls += 1;
      if (calls <= 5) throw busy;
      return 'ok';
    },
    isBusy,
    async (ms) => void waits.push(ms),
  );
  expect(result).toBe('ok');
  expect(waits).toEqual([15000, 30000, 60000, 120000, 120000]);
});

it('a non-busy error is thrown at once, with no wait', async () => {
  const waits: number[] = [];
  await expect(
    retrySessionBusy(async () => {
      throw new Error('bad request');
    }, isBusy, async (ms) => void waits.push(ms)),
  ).rejects.toThrow('bad request');
  expect(waits).toEqual([]);
});

it('a stopped caller ends the busy retry loop', async () => {
  let calls = 0;
  await expect(
    retrySessionBusy(
      async () => {
        calls += 1;
        throw busy;
      },
      isBusy,
      async () => {},
      () => calls < 2,
    ),
  ).rejects.toThrow('busy');
  expect(calls).toBe(2);
});

it('a resume timeout is retried up to 3 times, then the last error is thrown', async () => {
  expect(RESUME_RETRY_LIMIT).toBe(3);
  let calls = 0;
  const timeout = Object.assign(new Error('resume timed out'), { code: 'RESUME_TIMEOUT' });
  await expect(
    retryResumeTimeout(async () => {
      calls += 1;
      throw timeout;
    }, (e) => (e as any)?.code === 'RESUME_TIMEOUT'),
  ).rejects.toThrow('resume timed out');
  expect(calls).toBe(1 + RESUME_RETRY_LIMIT);
});
