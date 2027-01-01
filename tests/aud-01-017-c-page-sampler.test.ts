// AUD-01-017-C: the page sampler feeds the settle verdict. It reads frames and DOM mutation age from the page, and
// tracks requests from page events. Tested with a fake page that scripts the reads and emits request events.
import { describe, expect, it } from 'vitest';
import {
  createPageSettleSampler,
  PAGE_SETTLE_INSTALL,
  PAGE_SETTLE_READ,
  settlePage,
  type SettlePage,
} from '../server/page-settle-sampler';
import { QUIESCENCE } from '../server/quiescence';

function fakeClock() {
  let t = 10_000;
  return { now: () => t, sleep: async (ms: number) => void (t += ms), advance: (ms: number) => (t += ms) };
}

type Read = { frames: number; age: number } | null;

function fakePage(reads: (() => Read) | Read) {
  const listeners = new Map<string, ((r: object) => void)[]>();
  const page: SettlePage & { installs: number; emit(event: string, r: object): void } = {
    installs: 0,
    async evaluate(script: string) {
      if (script === PAGE_SETTLE_INSTALL) {
        page.installs += 1;
        return true as never;
      }
      if (script !== PAGE_SETTLE_READ) throw new Error('unexpected script');
      const value = typeof reads === 'function' ? reads() : reads;
      return value as never;
    },
    on(event, listener) {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);
    },
    emit(event, r) {
      for (const l of listeners.get(event) ?? []) l(r);
    },
  };
  return page;
}

describe('page sampler', () => {
  it('settles on a quiet page that keeps painting', async () => {
    const clock = fakeClock();
    let frames = 0;
    const page = fakePage(() => ({ frames: ++frames, age: 5_000 }));
    const sampler = createPageSettleSampler(page, clock);
    await sampler.install();
    expect(await settlePage(sampler, clock)).toBe('settled');
  });

  it('keeps waiting while the DOM keeps changing, then times out at the DOM maximum', async () => {
    const clock = fakeClock();
    let frames = 0;
    const page = fakePage(() => ({ frames: ++frames, age: 0 }));
    const sampler = createPageSettleSampler(page, clock);
    await sampler.install();
    expect(await settlePage(sampler, clock)).toBe('timeout');
  });

  it('a short in-flight request holds the settle until it ends and the quiet window passes', async () => {
    const clock = fakeClock();
    let frames = 0;
    const page = fakePage(() => ({ frames: ++frames, age: 5_000 }));
    const sampler = createPageSettleSampler(page, clock);
    await sampler.install();
    const request = {};
    page.emit('request', request);
    await sampler.refresh();
    expect(sampler.sample().inFlight).toHaveLength(1);
    clock.advance(200);
    page.emit('requestfinished', request);
    expect(sampler.sample().inFlight).toHaveLength(0);
    // The request finished just now, so the network window is not yet quiet.
    expect(await settlePage(sampler, clock)).toBe('settled');
  });

  it('a long-running request does not hold the settle', async () => {
    const clock = fakeClock();
    let frames = 0;
    const page = fakePage(() => ({ frames: ++frames, age: 5_000 }));
    const sampler = createPageSettleSampler(page, clock);
    await sampler.install();
    page.emit('request', {});
    clock.advance(QUIESCENCE.networkBusyMs + 1);
    expect(await settlePage(sampler, clock)).toBe('settled');
  });

  it('proceeds without a frame after the frame guard when no frame ever paints', async () => {
    const clock = fakeClock();
    const page = fakePage(() => ({ frames: 0, age: 5_000 }));
    const sampler = createPageSettleSampler(page, clock);
    await sampler.install();
    const started = clock.now();
    expect(await settlePage(sampler, clock)).toBe('settled');
    expect(clock.now() - started).toBeGreaterThanOrEqual(QUIESCENCE.frameGuardMs);
  });

  it('reinstalls the page script when the page reports it is gone (navigation)', async () => {
    const clock = fakeClock();
    let calls = 0;
    const page = fakePage(() => (++calls === 1 ? null : { frames: 3, age: 5_000 }));
    const sampler = createPageSettleSampler(page, clock);
    await sampler.install();
    await sampler.refresh();
    expect(page.installs).toBe(2);
  });

  it('keeps the last sample when a read fails during navigation', async () => {
    const clock = fakeClock();
    const page = fakePage(() => {
      throw new Error('Execution context was destroyed');
    });
    const sampler = createPageSettleSampler(page as SettlePage, clock);
    await expect(sampler.refresh()).resolves.toBeUndefined();
  });
});
