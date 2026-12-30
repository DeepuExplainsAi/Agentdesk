import { describe, it, expect } from 'vitest';
import { shouldSendFrame } from '../server/screencast-pacer';

// Spec file 00 row 267: "paces screencast frames". The row gives no numeric interval, so the caller supplies it.
describe('AUD-00-267-B screencast frame pacing', () => {
  it('sends the first frame at once', () => {
    expect(shouldSendFrame({ lastSentAt: null, now: 1000, minIntervalMs: 100, awaitingAck: false })).toBe(true);
  });

  it('holds a frame while the previous one is unacknowledged', () => {
    expect(
      shouldSendFrame({ lastSentAt: 0, now: 10_000, minIntervalMs: 100, awaitingAck: true }),
    ).toBe(false);
  });

  it('holds a frame that arrives inside the minimum interval', () => {
    expect(shouldSendFrame({ lastSentAt: 1000, now: 1099, minIntervalMs: 100, awaitingAck: false })).toBe(false);
  });

  it('sends once the minimum interval has elapsed exactly', () => {
    expect(shouldSendFrame({ lastSentAt: 1000, now: 1100, minIntervalMs: 100, awaitingAck: false })).toBe(true);
  });

  it('rejects a non-positive interval', () => {
    expect(() => shouldSendFrame({ lastSentAt: null, now: 1, minIntervalMs: 0, awaitingAck: false })).toThrow(
      /interval/,
    );
  });
});
