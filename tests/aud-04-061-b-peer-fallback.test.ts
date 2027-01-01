import { describe, it, expect } from 'vitest';
import { httpFallbackStatus, HTTP_FALLBACK_TIMEOUT_MS, arrivalCheckDelayMs, keepWaitingForHost } from '../server/peer-fallback';

// Spec file 04 row 061: HTTP fallback timeout 15,000 ms; HTTP 304 without cached state is a protocol error; a sleeping
// host is checked every 30,000 ms, the wait caps at 60,000 ms, and a 60,000 ms arrival ticket margin applies.
describe('AUD-04-061-B peer fallback and sleeping-host wait', () => {
  it('names the 15,000 ms HTTP fallback timeout', () => {
    expect(HTTP_FALLBACK_TIMEOUT_MS).toBe(15_000);
  });

  it('rejects a 304 that has no cached state, and uses the cache when it exists', () => {
    expect(httpFallbackStatus(304, false)).toBe('protocol-error');
    expect(httpFallbackStatus(304, true)).toBe('use-cache');
    expect(httpFallbackStatus(200, false)).toBe('ok');
  });

  it('checks the sleeping host every 30,000 ms, stopping at the 60,000 ms cap', () => {
    expect(arrivalCheckDelayMs(0)).toBe(30_000);
    expect(arrivalCheckDelayMs(30_000)).toBe(30_000);
    expect(arrivalCheckDelayMs(50_000)).toBe(10_000);
    expect(arrivalCheckDelayMs(60_000)).toBe(0);
  });

  it('keeps waiting only inside the cap and outside the 60,000 ms ticket margin', () => {
    expect(keepWaitingForHost({ waitedMs: 10_000, ticketRemainingMs: 200_000 })).toBe(true);
    expect(keepWaitingForHost({ waitedMs: 60_000, ticketRemainingMs: 200_000 })).toBe(false);
    expect(keepWaitingForHost({ waitedMs: 10_000, ticketRemainingMs: 60_000 })).toBe(false);
  });
});
