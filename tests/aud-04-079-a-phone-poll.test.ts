import { it, expect } from 'vitest';
import { PHONE_BOT_TIMING, pollRetryDelayMs, pollStatusAction, transferTimedOut } from '../server/phone-bot-poll';

// AUD-04-079-A: dedicated phone bot polling. Send times out at 60000 ms and media transfer at 300000 ms. HTTP 409 means
// another poller replaced this one, so polling stops. HTTP 429 pauses polling for 60000 ms. Transient poll errors retry
// exponentially from 2000 ms to 60000 ms.
it('names the phone bot polling timings from the spec', () => {
  expect(PHONE_BOT_TIMING).toEqual({
    sendMs: 60_000,
    mediaMs: 300_000,
    rateLimitPauseMs: 60_000,
    retryStartMs: 2_000,
    retryMaxMs: 60_000,
  });
});

it('retries transient poll errors from 2000 ms, doubling up to 60000 ms', () => {
  expect(pollRetryDelayMs(0)).toBe(2_000);
  expect(pollRetryDelayMs(1)).toBe(4_000);
  expect(pollRetryDelayMs(5)).toBe(60_000);
  expect(pollRetryDelayMs(30)).toBe(60_000);
});

it('stops when another poller replaced this one (409) and pauses on a rate limit (429)', () => {
  expect(pollStatusAction(409)).toBe('stop');
  expect(pollStatusAction(429)).toBe('pause-60000');
  expect(pollStatusAction(500)).toBe('retry');
});

it('times out sends at 60000 ms and media transfers at 300000 ms', () => {
  expect(transferTimedOut('send', 59_999)).toBe(false);
  expect(transferTimedOut('send', 60_000)).toBe(true);
  expect(transferTimedOut('media', 299_999)).toBe(false);
  expect(transferTimedOut('media', 300_000)).toBe(true);
});
