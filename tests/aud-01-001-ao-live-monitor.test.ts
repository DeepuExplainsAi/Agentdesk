import { it, expect } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startLiveMonitor, readLiveSources } from '../server/resource-monitor';

// Spec file 01, section 8.9: the monitor samples process RSS, event-loop latency in 20 ms buckets, queue counts and disk
// usage, and writes them to the rotating sample log. This test runs the real sources with short intervals.
it('reads real process memory and disk usage for the data folder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mon-'));
  try {
    const sources = readLiveSources(dir, () => ({ turns: 1 }));
    expect(sources.rssBytes()).toBeGreaterThan(0);
    expect(sources.diskUsedPct()).toBeGreaterThanOrEqual(0);
    expect(sources.diskUsedPct()).toBeLessThanOrEqual(100);
    expect(sources.queues()).toEqual({ turns: 1 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('writes samples to the log while running, and stops writing after stop', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mon-run-'));
  const logPath = join(dir, 'samples.log');
  try {
    const stop = startLiveMonitor({ dataDir: dir, logPath, sampleMs: 20, summaryMs: 60000, queues: () => ({}) });
    await new Promise((r) => setTimeout(r, 150));
    stop();
    const count = readFileSync(logPath, 'utf8').split('\n').filter(Boolean).length;
    expect(count).toBeGreaterThanOrEqual(2);
    const first = JSON.parse(readFileSync(logPath, 'utf8').split('\n')[0]);
    expect(first.kind).toBe('sample');
    expect(Object.keys(first.loop).length).toBeGreaterThan(0);
    await new Promise((r) => setTimeout(r, 100));
    expect(readFileSync(logPath, 'utf8').split('\n').filter(Boolean).length).toBe(count);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
