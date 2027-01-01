// AUD-01-059-A: stall stack capture plan. Five samples spaced 1,000 ms apart; each keeps the first 40 frames; a sample
// that runs past 2,000 ms is recorded as a timeout and the capture moves on. Sampling and sleeping are injected, so the
// plan runs without a debugger attached (the live attach is the open part).
import { describe, it, expect } from 'vitest';
import { STACK_CAPTURE, trimFrames, runStackCapture } from '../server/stall-stack-capture';

describe('stall stack capture plan', () => {
  it('uses 5 samples, 1,000 ms apart, 40 frames, 2,000 ms step timeout', () => {
    expect(STACK_CAPTURE).toEqual({ samples: 5, spacingMs: 1000, framesPerSample: 40, stepTimeoutMs: 2000 });
  });

  it('keeps the first 40 frames', () => {
    const frames = Array.from({ length: 55 }, (_, i) => `f${i}`);
    const trimmed = trimFrames(frames);
    expect(trimmed.length).toBe(40);
    expect(trimmed[0]).toBe('f0');
    expect(trimmed[39]).toBe('f39');
  });

  it('takes five samples spaced 1,000 ms apart and records each', async () => {
    const waits: number[] = [];
    const out = await runStackCapture({
      sleep: async (ms) => {
        waits.push(ms);
      },
      sample: async () => ({ frames: ['a', 'b'], heapUsedBytes: 10 }),
    });
    expect(waits).toEqual([1000, 1000, 1000, 1000, 1000]);
    expect(out.samples.length).toBe(5);
    expect(out.samples[0]).toEqual({ timedOut: false, frames: ['a', 'b'], heapUsedBytes: 10 });
  });

  it('records a sample that exceeds the step timeout as timed out and keeps going', async () => {
    let n = 0;
    const out = await runStackCapture({
      sleep: async () => {},
      sample: () => {
        n++;
        return n === 2 ? new Promise(() => {}) : Promise.resolve({ frames: ['x'], heapUsedBytes: 1 });
      },
    });
    expect(out.samples.length).toBe(5);
    expect(out.samples[1]).toEqual({ timedOut: true, frames: [], heapUsedBytes: null });
    expect(out.samples[2].timedOut).toBe(false);
  });
});
