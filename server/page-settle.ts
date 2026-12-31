// Spec file 01 (AUD-01-017-B): the settle loop. Samples the page every pollMs and asks settleVerdict for a verdict.
// Clock and sampler are injected: the live sampler (page.evaluate and request events) is wired separately.
import { QUIESCENCE, settleVerdict, type SettleVerdict } from './quiescence';

export type SettleSample = {
  frameAt: number | undefined;
  lastDomMutationAt: number;
  inFlight: { startedAt: number }[];
  lastRequestEndAt: number;
};

export type SettleClock = { now(): number; sleep(ms: number): Promise<void> };

export async function awaitSettled(sample: () => SettleSample, clock: SettleClock): Promise<SettleVerdict> {
  const startedAt = clock.now();
  for (;;) {
    const verdict = settleVerdict({ now: clock.now(), startedAt, ...sample() });
    if (verdict !== 'waiting') return verdict;
    await clock.sleep(QUIESCENCE.pollMs);
  }
}
