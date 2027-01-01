// AUD-04-063-A: remote host restart wait and event buffering. Retry window 30 minutes, payload bound 1,048,576 bytes,
// catch-up buffer of the newest 1,000 events.
import { describe, it, expect } from 'vitest';
import { HOST_STREAM, restartRetryAllowed, HostEventBuffer } from '../server/host-event-buffer';

describe('host stream bounds', () => {
  it('uses the spec bounds', () => {
    expect(HOST_STREAM).toEqual({ retryWindowMs: 1_800_000, payloadBytes: 1_048_576, catchUpEvents: 1_000 });
  });
});

describe('restart retry window', () => {
  it('allows retries up to 30 minutes after the restart announcement', () => {
    expect(restartRetryAllowed({ announcedAt: 0, now: 1_799_999 })).toBe(true);
    expect(restartRetryAllowed({ announcedAt: 0, now: 1_800_000 })).toBe(false);
  });
});

describe('host event buffer', () => {
  it('refuses a payload over 1,048,576 bytes and keeps the stream', () => {
    const b = new HostEventBuffer();
    expect(b.push('x'.repeat(1_048_577))).toBe('too-large');
    expect(b.push('small')).toBe('accepted');
    expect(b.size).toBe(1);
  });

  it('keeps the newest 1,000 events for catch-up', () => {
    const b = new HostEventBuffer();
    for (let i = 0; i < 1_005; i++) b.push(String(i));
    expect(b.size).toBe(1_000);
    const drained = b.drain();
    expect(drained[0]).toBe('5');
    expect(drained[drained.length - 1]).toBe('1004');
    expect(b.size).toBe(0);
  });
});
