import { it, expect } from 'vitest';
import { startResourceSampler, RESOURCE_SAMPLE_MS, RESOURCE_SUMMARY_MS } from '../server/resource-sampler';
import { LoopLatencyHistogram } from '../server/loop-latency';

// Spec file 01, section 8.9: the resource monitor samples RSS, event-loop latency buckets, active queues and disk
// usage every 60 seconds, and writes a 15-minute summary. Time and the scheduler are injected so the test runs at once.
function fakeScheduler() {
  let now = 0;
  const timers: { due: number; every: number; fn: () => void; id: number }[] = [];
  let nextId = 1;
  return {
    now: () => now,
    setInterval: (fn: () => void, every: number) => {
      const id = nextId++;
      timers.push({ due: now + every, every, fn, id });
      return id;
    },
    clearInterval: (id: unknown) => {
      const i = timers.findIndex((t) => t.id === id);
      if (i >= 0) timers.splice(i, 1);
    },
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const next = timers.filter((t) => t.due <= end).sort((a, b) => a.due - b.due)[0];
        if (!next) break;
        now = next.due;
        next.due += next.every;
        next.fn();
      }
      now = end;
    },
  };
}

it('uses the spec values', () => {
  expect(RESOURCE_SAMPLE_MS).toBe(60000);
  expect(RESOURCE_SUMMARY_MS).toBe(15 * 60000);
});

it('writes one sample per 60 seconds, with memory, loop latency, queues and disk', () => {
  const sched = fakeScheduler();
  const lines: string[] = [];
  const hist = new LoopLatencyHistogram();
  hist.record(5);
  hist.record(45);
  const stop = startResourceSampler({
    log: { append: (line) => lines.push(line) },
    sources: {
      rssBytes: () => 123456789,
      loop: () => hist.snapshot(),
      queues: () => ({ turns: 2, mailbox: 1 }),
      diskUsedPct: () => 61.5,
    },
    now: sched.now,
    setInterval: sched.setInterval,
    clearInterval: sched.clearInterval,
  });
  sched.advance(59999);
  expect(lines).toHaveLength(0);
  sched.advance(1);
  expect(lines).toHaveLength(1);
  const first = JSON.parse(lines[0]);
  expect(first).toMatchObject({ kind: 'sample', at: 60000, rssBytes: 123456789, queues: { turns: 2, mailbox: 1 }, diskUsedPct: 61.5 });
  expect(first.loop).toEqual({ '0': 1, '40': 1 });
  stop();
});

it('writes a 15-minute summary with the sample count and the maxima', () => {
  const sched = fakeScheduler();
  const lines: string[] = [];
  let rss = 100;
  let disk = 50;
  startResourceSampler({
    log: { append: (line) => lines.push(line) },
    sources: { rssBytes: () => rss, loop: () => ({}), queues: () => ({}), diskUsedPct: () => disk },
    now: sched.now,
    setInterval: sched.setInterval,
    clearInterval: sched.clearInterval,
  });
  for (let i = 0; i < 15; i++) {
    rss = 100 + i;
    disk = 50 + i;
    sched.advance(60000);
  }
  const summaries = lines.map((l) => JSON.parse(l)).filter((l) => l.kind === 'summary');
  expect(summaries).toHaveLength(1);
  expect(summaries[0]).toMatchObject({ kind: 'summary', from: 0, to: 900000, samples: 15, maxRssBytes: 114, maxDiskUsedPct: 64 });
});

it('stop prevents further samples', () => {
  const sched = fakeScheduler();
  const lines: string[] = [];
  const stop = startResourceSampler({
    log: { append: (line) => lines.push(line) },
    sources: { rssBytes: () => 1, loop: () => ({}), queues: () => ({}), diskUsedPct: () => 1 },
    now: sched.now,
    setInterval: sched.setInterval,
    clearInterval: sched.clearInterval,
  });
  sched.advance(60000);
  stop();
  sched.advance(600000);
  expect(lines.filter((l) => JSON.parse(l).kind === 'sample')).toHaveLength(1);
});
