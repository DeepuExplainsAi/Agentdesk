// AUD-04-077-A: messaging gateway watchdog timing. Keep-alive 25 s, health poll 15 s, wire silence 90 s, loop stall past
// 300 s, three stalls inside one hour is degraded, ack within 10 s inside a 300 s send deadline, history sync stall 120 s.
import { describe, it, expect } from 'vitest';
import {
  GATEWAY_WATCHDOG,
  keepAliveDue,
  healthPollDue,
  wireSilenceDisconnect,
  LoopStallCounter,
  ackExpired,
  sendDeadlineExpired,
  historySyncStalled,
} from '../server/gateway-watchdog';

describe('gateway watchdog constants', () => {
  it('uses the spec timings', () => {
    expect(GATEWAY_WATCHDOG).toEqual({
      keepAliveMs: 25_000,
      healthPollMs: 15_000,
      wireSilenceMs: 90_000,
      loopStallMs: 300_000,
      stallWindowMs: 3_600_000,
      stallTrip: 3,
      ackMs: 10_000,
      sendDeadlineMs: 300_000,
      historySyncStallMs: 120_000,
    });
  });
});

describe('keep-alive and health poll', () => {
  it('sends a keep-alive every 25 seconds and polls health every 15 seconds', () => {
    expect(keepAliveDue(0, 24_999)).toBe(false);
    expect(keepAliveDue(0, 25_000)).toBe(true);
    expect(healthPollDue(0, 14_999)).toBe(false);
    expect(healthPollDue(0, 15_000)).toBe(true);
  });
});

describe('wire silence', () => {
  it('requests disconnect recovery after 90 seconds of complete silence', () => {
    expect(wireSilenceDisconnect({ lastWireAt: 0, now: 89_999 })).toBe(false);
    expect(wireSilenceDisconnect({ lastWireAt: 0, now: 90_000 })).toBe(true);
  });
});

describe('message-loop stall counter', () => {
  it('counts only stalls longer than 300 seconds', () => {
    const c = new LoopStallCounter();
    expect(c.record(0, 300_000)).toBe('ok');
    expect(c.stalls).toBe(0);
  });

  it('is degraded when three stalls fall inside one hour', () => {
    const c = new LoopStallCounter();
    expect(c.record(0, 301_000)).toBe('ok');
    expect(c.record(1_000_000, 301_000)).toBe('ok');
    expect(c.record(2_000_000, 301_000)).toBe('degraded');
  });

  it('forgets stalls older than one hour', () => {
    const c = new LoopStallCounter();
    c.record(0, 301_000);
    c.record(1_000_000, 301_000);
    expect(c.record(3_600_001, 301_000)).toBe('ok');
  });
});

describe('send acknowledgment and deadline', () => {
  it('expires an acknowledgment that does not arrive within 10 seconds', () => {
    expect(ackExpired({ sentAt: 0, ackedAt: undefined, now: 9_999 })).toBe(false);
    expect(ackExpired({ sentAt: 0, ackedAt: undefined, now: 10_000 })).toBe(true);
    expect(ackExpired({ sentAt: 0, ackedAt: 5_000, now: 10_000 })).toBe(false);
  });

  it('expires the whole send at 300 seconds', () => {
    expect(sendDeadlineExpired({ startedAt: 0, now: 299_999 })).toBe(false);
    expect(sendDeadlineExpired({ startedAt: 0, now: 300_000 })).toBe(true);
  });
});

describe('history sync stall', () => {
  it('times out at 120 seconds', () => {
    expect(historySyncStalled({ startedAt: 0, now: 119_999 })).toBe(false);
    expect(historySyncStalled({ startedAt: 0, now: 120_000 })).toBe(true);
  });
});
