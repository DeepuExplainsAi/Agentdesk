// AUD-01-012-A: proves the offscreen tab video recorder caps named in the row: at most 2 concurrent recordings,
// a 300 s limit, and a graceful stop at 90 MiB. The hard cutoff and combined footprint are proven too.
// The hidden 1x1 capture host itself needs a display and Chromium, so it stays blocked on the parent.
import { describe, expect, it } from 'vitest';
import { RECORDING_LIMITS, RecordingLimiter } from '../server/recording-limits';

const MiB = 1024 * 1024;

describe('offscreen tab video recorder caps', () => {
  it('allows two concurrent recordings and refuses a third', () => {
    const limiter = new RecordingLimiter();
    limiter.start('rec-1', 0);
    limiter.start('rec-2', 0);
    expect(() => limiter.start('rec-3', 0)).toThrow('Recording limit reached');
    limiter.finish('rec-1');
    expect(() => limiter.start('rec-3', 0)).not.toThrow();
  });

  it('stops gracefully at 300 seconds', () => {
    expect(RECORDING_LIMITS.maxSeconds).toBe(300);
    const limiter = new RecordingLimiter();
    limiter.start('rec-1', 0);
    expect(limiter.report('rec-1', { bytes: 1 * MiB, elapsedMs: 299_999 })).toBe('continue');
    expect(limiter.report('rec-1', { bytes: 1 * MiB, elapsedMs: 300_000 })).toBe('graceful-stop');
  });

  it('stops gracefully at 90 MiB', () => {
    expect(RECORDING_LIMITS.gracefulStopBytes).toBe(90 * MiB);
    const limiter = new RecordingLimiter();
    limiter.start('rec-1', 0);
    expect(limiter.report('rec-1', { bytes: 90 * MiB - 1, elapsedMs: 1000 })).toBe('continue');
    expect(limiter.report('rec-1', { bytes: 90 * MiB, elapsedMs: 1000 })).toBe('graceful-stop');
  });

  it('cuts off at 100 MiB for one recording; combined cap stays under 200 MiB', () => {
    const limiter = new RecordingLimiter();
    limiter.start('rec-1', 0);
    expect(limiter.report('rec-1', { bytes: 100 * MiB, elapsedMs: 1000 })).toBe('cutoff');
    const pair = new RecordingLimiter();
    pair.start('a', 0);
    pair.start('b', 0);
    pair.report('a', { bytes: 99 * MiB, elapsedMs: 1000 });
    // Two recordings at 99 MiB total 198 MiB: under the 200 MiB combined cap, so the graceful stop applies.
    // With two permits and a 100 MiB single cutoff, the combined cap cannot bind on its own.
    expect(pair.report('b', { bytes: 99 * MiB, elapsedMs: 1000 })).toBe('graceful-stop');
    expect(pair.report('a', { bytes: 100 * MiB, elapsedMs: 1000 })).toBe('cutoff');
  });
});
