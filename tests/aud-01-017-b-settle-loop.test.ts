import { it, expect } from 'vitest';
import { awaitSettled, type SettleSample } from '../server/page-settle';
import { QUIESCENCE } from '../server/quiescence';

// AUD-01-017-B: the settle loop. It samples the page every pollMs and asks settleVerdict for a verdict.
// The clock and the sampler are injected, so the loop runs without Chromium.
function run(sample: (now: number) => SettleSample) {
  let now = 0;
  const clock = { now: () => now, sleep: async (ms: number) => void (now += ms) };
  return awaitSettled(() => sample(now), clock);
}

it('a quiet page settles once the DOM has been quiet for domQuietMs', async () => {
  const verdict = await run(() => ({ frameAt: 0, lastDomMutationAt: 0, inFlight: [], lastRequestEndAt: 0 }));
  expect(verdict).toBe('settled');
});

it('a page that keeps mutating the DOM times out at domMaxMs', async () => {
  const verdict = await run((now) => ({ frameAt: 0, lastDomMutationAt: now, inFlight: [], lastRequestEndAt: 0 }));
  expect(verdict).toBe('timeout');
});

it('without a repaint the frame guard lets the settle proceed after frameGuardMs', async () => {
  const verdict = await run(() => ({ frameAt: undefined, lastDomMutationAt: 0, inFlight: [], lastRequestEndAt: 0 }));
  expect(verdict).toBe('settled');
});

it('a request in flight longer than networkBusyMs does not hold the settle', async () => {
  const verdict = await run(() => ({
    frameAt: 0,
    lastDomMutationAt: 0,
    inFlight: [{ startedAt: 0 }],
    lastRequestEndAt: 0,
  }));
  expect(verdict).toBe('settled');
  expect(QUIESCENCE.networkBusyMs).toBe(800);
});
