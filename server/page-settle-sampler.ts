// Spec file 01 (AUD-01-017-C): the live page sampler for the settle loop. The page keeps a frame counter, the time of
// the last DOM mutation, and the request events come from the page. The verdict is still settleVerdict (AUD-01-017-A).
// Page clock and Node clock differ, so the page reports the age of the last mutation and it is converted here.
import { QUIESCENCE, settleVerdict, type SettleVerdict } from './quiescence';
import type { SettleClock, SettleSample } from './page-settle';

export const PAGE_SETTLE_INSTALL = `(() => {
  if (window.__adSettle) return true;
  const s = { frames: 0, lastMutation: performance.now() };
  window.__adSettle = s;
  const tick = () => { s.frames += 1; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  new MutationObserver(() => { s.lastMutation = performance.now(); })
    .observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  return true;
})()`;

export const PAGE_SETTLE_READ = `(() => window.__adSettle
  ? { frames: window.__adSettle.frames, age: performance.now() - window.__adSettle.lastMutation }
  : null)()`;

export interface SettlePage {
  evaluate<T>(script: string): Promise<T>;
  on(event: 'request' | 'requestfinished' | 'requestfailed', listener: (request: object) => void): void;
}

export function createPageSettleSampler(page: SettlePage, clock: SettleClock) {
  const inFlight = new Map<object, number>();
  let lastRequestEndAt = -Infinity;
  let frameAt: number | undefined;
  let framesSeen: number | undefined;
  let lastDomMutationAt = clock.now();

  page.on('request', (request) => inFlight.set(request, clock.now()));
  const finish = (request: object) => {
    if (inFlight.delete(request)) lastRequestEndAt = clock.now();
  };
  page.on('requestfinished', finish);
  page.on('requestfailed', finish);

  return {
    async install(): Promise<void> {
      await page.evaluate<boolean>(PAGE_SETTLE_INSTALL);
    },
    /** Reads the page. A missing page script (navigation) is reinstalled; a failed read keeps the last sample. */
    async refresh(): Promise<void> {
      let state: { frames: number; age: number } | null;
      try {
        state = await page.evaluate<{ frames: number; age: number } | null>(PAGE_SETTLE_READ);
      } catch {
        return;
      }
      if (!state) {
        await this.install();
        framesSeen = undefined;
        return;
      }
      // The first read is the baseline; a later increase means a frame painted since the last read.
      if (framesSeen !== undefined && state.frames > framesSeen) frameAt = clock.now();
      framesSeen = state.frames;
      lastDomMutationAt = clock.now() - state.age;
    },
    sample(): SettleSample {
      return {
        frameAt,
        lastDomMutationAt,
        inFlight: [...inFlight.values()].map((startedAt) => ({ startedAt })),
        lastRequestEndAt,
      };
    },
  };
}

export type PageSettleSampler = ReturnType<typeof createPageSettleSampler>;

/** The settle loop over the live sampler: refresh, take the verdict, and poll every pollMs until it is not waiting. */
export async function settlePage(sampler: PageSettleSampler, clock: SettleClock): Promise<SettleVerdict> {
  const startedAt = clock.now();
  for (;;) {
    await sampler.refresh();
    const verdict = settleVerdict({ now: clock.now(), startedAt, ...sampler.sample() });
    if (verdict !== 'waiting') return verdict;
    await clock.sleep(QUIESCENCE.pollMs);
  }
}
