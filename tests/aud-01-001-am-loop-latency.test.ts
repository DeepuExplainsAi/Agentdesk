import { it, expect } from 'vitest';
import { LoopLatencyHistogram, LOOP_BUCKET_MS } from '../server/loop-latency';

// Spec file 01, section 8.9: the resource sampler keeps event-loop latency histograms in 20 ms buckets.
it('uses 20 ms buckets', () => {
  expect(LOOP_BUCKET_MS).toBe(20);
});

it('places a delay in the bucket that starts at its floor to 20 ms', () => {
  const h = new LoopLatencyHistogram();
  h.record(0);
  h.record(19.9);
  h.record(20);
  h.record(65);
  expect(h.snapshot()).toEqual({ '0': 2, '20': 1, '60': 1 });
});

it('ignores negative and non-finite delays rather than counting them', () => {
  const h = new LoopLatencyHistogram();
  h.record(-1);
  h.record(Number.NaN);
  h.record(Infinity);
  expect(h.snapshot()).toEqual({});
});

it('resets after a snapshot so each sample window is separate', () => {
  const h = new LoopLatencyHistogram();
  h.record(5);
  h.snapshot();
  h.record(45);
  expect(h.snapshot()).toEqual({ '40': 1 });
});
