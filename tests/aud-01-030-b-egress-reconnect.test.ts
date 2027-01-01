import { describe, it, expect } from 'vitest';
import { egressReconnectDelayMs, egressHealthyReset, egressConnectTimedOut } from '../server/egress-reconnect';

// Spec file 01 row 030: reconnect backoff starts at 1 s, doubles to 60 s; resets after the channel stays healthy for
// 30 s; connect timeout 20 s.
describe('AUD-01-030-B egress channel reconnect policy', () => {
  it('starts at 1 second and doubles', () => {
    expect(egressReconnectDelayMs(0)).toBe(1000);
    expect(egressReconnectDelayMs(1)).toBe(2000);
    expect(egressReconnectDelayMs(3)).toBe(8000);
  });

  it('caps at 60 seconds', () => {
    expect(egressReconnectDelayMs(6)).toBe(60_000);
    expect(egressReconnectDelayMs(40)).toBe(60_000);
  });

  it('resets only after 30 continuous healthy seconds', () => {
    expect(egressHealthyReset({ healthySince: 0, now: 29_999 })).toBe(false);
    expect(egressHealthyReset({ healthySince: 0, now: 30_000 })).toBe(true);
  });

  it('times out a connect attempt at 20 seconds', () => {
    expect(egressConnectTimedOut({ startedAt: 0, now: 19_999 })).toBe(false);
    expect(egressConnectTimedOut({ startedAt: 0, now: 20_000 })).toBe(true);
  });
});
