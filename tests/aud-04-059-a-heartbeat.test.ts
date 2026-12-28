import { it, expect } from 'vitest';
import { heartbeatAction, readyDeadlineExpired, HEARTBEAT } from '../server/heartbeat';

// AUD-04-059-A: ping every 30000 ms; abort the socket when no pong arrives within 10000 ms of a ping; the handshake must
// reach ready within 15000 ms.
it('names the heartbeat timings from the spec', () => {
  expect(HEARTBEAT).toEqual({ pingEveryMs: 30_000, pongWithinMs: 10_000, readyWithinMs: 15_000 });
});

it('sends a ping after 30000 ms of silence and aborts 10000 ms after an unanswered ping', () => {
  expect(heartbeatAction({ now: 29_999, lastPongAt: 0, pingSentAt: undefined })).toBe('none');
  expect(heartbeatAction({ now: 30_000, lastPongAt: 0, pingSentAt: undefined })).toBe('ping');
  expect(heartbeatAction({ now: 39_999, lastPongAt: 0, pingSentAt: 30_000 })).toBe('none');
  expect(heartbeatAction({ now: 40_000, lastPongAt: 0, pingSentAt: 30_000 })).toBe('abort');
});

it('a pong clears the wait so the next ping is due 30000 ms later', () => {
  expect(heartbeatAction({ now: 40_000, lastPongAt: 40_000, pingSentAt: undefined })).toBe('none');
});

it('fails the handshake when ready is not reached within 15000 ms', () => {
  expect(readyDeadlineExpired({ startedAt: 0, now: 14_999, ready: false })).toBe(false);
  expect(readyDeadlineExpired({ startedAt: 0, now: 15_000, ready: false })).toBe(true);
  expect(readyDeadlineExpired({ startedAt: 0, now: 20_000, ready: true })).toBe(false);
});
