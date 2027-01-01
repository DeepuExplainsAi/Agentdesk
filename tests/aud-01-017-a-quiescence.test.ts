import { it, expect } from 'vitest';
import { settleVerdict, QUIESCENCE } from '../server/quiescence';

// AUD-01-017-A: settle verification after navigation or clicks. DOM quiet 150 ms (up to 30000 ms); network quiet 100 ms
// after the last request ends; a request in flight longer than 800 ms is treated as long-running (busy threshold) and
// does not hold the settle; the frame guard is 1500 ms. Polls run every 25 ms.
it('names the thresholds from the spec', () => {
  expect(QUIESCENCE).toEqual({
    frameGuardMs: 1_500,
    domQuietMs: 150,
    domMaxMs: 30_000,
    networkQuietMs: 100,
    networkBusyMs: 800,
    pollMs: 25,
    loadTimeoutMs: 30_000,
    settleWindowMs: 5_000,
    postRedirectMs: 5_000,
    redirectReads: 2,
  });
});

it('waits while the DOM is still mutating and settles after 150 ms of quiet', () => {
  const base = { startedAt: 0, frameAt: 10, inFlight: [] as { startedAt: number }[], lastRequestEndAt: 0 };
  expect(settleVerdict({ ...base, now: 200, lastDomMutationAt: 100 })).toBe('waiting');
  expect(settleVerdict({ ...base, now: 250, lastDomMutationAt: 100 })).toBe('settled');
});

it('holds for a request in flight under 800 ms and for 100 ms after the last request ends', () => {
  const base = { startedAt: 0, frameAt: 10, lastDomMutationAt: 0 };
  expect(settleVerdict({ ...base, now: 500, inFlight: [{ startedAt: 0 }], lastRequestEndAt: 0 })).toBe('waiting');
  expect(settleVerdict({ ...base, now: 1050, inFlight: [], lastRequestEndAt: 1000 })).toBe('waiting');
  expect(settleVerdict({ ...base, now: 1100, inFlight: [], lastRequestEndAt: 1000 })).toBe('settled');
});

it('does not let a request that is past the busy threshold hold the settle', () => {
  expect(settleVerdict({ startedAt: 0, frameAt: 10, lastDomMutationAt: 0, now: 900, inFlight: [{ startedAt: 0 }], lastRequestEndAt: 0 })).toBe('settled');
});

it('times out when the DOM never goes quiet within 30000 ms', () => {
  expect(settleVerdict({ startedAt: 0, frameAt: 10, lastDomMutationAt: 29_990, now: 30_000, inFlight: [], lastRequestEndAt: 0 })).toBe('timeout');
});

it('the frame guard proceeds when no repaint is seen within 1500 ms', () => {
  expect(settleVerdict({ startedAt: 0, frameAt: undefined, lastDomMutationAt: 0, now: 1_500, inFlight: [], lastRequestEndAt: 0 })).toBe('settled');
  expect(settleVerdict({ startedAt: 0, frameAt: undefined, lastDomMutationAt: 0, now: 1_000, inFlight: [], lastRequestEndAt: 0 })).toBe('waiting');
});
