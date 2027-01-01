import { it, expect } from 'vitest';
import { mkdtempSync, readFileSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STALL_LOG_BYTES, stallEpisodeLine, openStallLog } from '../server/stall-diagnostic';
import { startStallMonitor } from '../server/stall-monitor';
import { STALL_CAPTURE } from '../server/stall-capture-policy';

// Spec file 01 row 6 (AUD-01-004), slice E: each capture episode is written to the rotating diagnostic log at
// 256 KiB. The inspector session is not part of this slice. Proof that the spec numbers are pinned: the first test.
it('the diagnostic log is 256 KiB and the stall thresholds match the spec', () => {
  expect(STALL_LOG_BYTES).toBe(256 * 1024);
  expect(STALL_CAPTURE.pollMs).toBe(250);
  expect(STALL_CAPTURE.stallMs).toBe(3000);
});

it('an episode line carries only the index, heartbeat age, rss and time', () => {
  const line = stallEpisodeLine({ index: 2, heartbeatAgeMs: 3100, rssBytes: 1_700_000_000 }, 1234);
  const parsed = JSON.parse(line);
  expect(parsed).toEqual({ event: 'stall.capture', index: 2, heartbeatAgeMs: 3100, rssBytes: 1_700_000_000, at: 1234 });
  expect(Object.keys(parsed).sort()).toEqual(['at', 'event', 'heartbeatAgeMs', 'index', 'rssBytes']);
});

it('openStallLog writes stall-diagnostic.log in the data folder and rotates at 256 KiB', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-stall-log-'));
  try {
    const log = openStallLog(dir);
    writeFileSync(join(dir, 'stall-diagnostic.log'), 'x'.repeat(STALL_LOG_BYTES - 10));
    log.append('0123456789ABCDEF');
    expect(existsSync(join(dir, 'stall-diagnostic.log.1'))).toBe(true);
    expect(readFileSync(join(dir, 'stall-diagnostic.log'), 'utf8')).toBe('0123456789ABCDEF\n');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a real stall is captured by the monitor and written to the log', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-stall-int-'));
  try {
    const log = openStallLog(dir);
    const captured = new Promise<void>((resolve) => {
      startStallMonitor({
        limits: { ...STALL_CAPTURE, stallMs: 100, stallRssBytes: 0, cooldownMs: 0, maxEpisodes: 3 },
        pollMs: 20,
        heartbeatMs: 60_000,
        onCapture: (episode) => {
          log.append(stallEpisodeLine(episode, Date.now()));
          resolve();
        },
      }).then(async (monitor) => {
        await captured;
        await monitor.close();
      });
    });
    await Promise.race([captured, new Promise((_, reject) => setTimeout(() => reject(new Error('no capture')), 5000))]);
    const text = readFileSync(join(dir, 'stall-diagnostic.log'), 'utf8');
    expect(JSON.parse(text.trim().split('\n')[0]).event).toBe('stall.capture');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('index.ts starts the stall monitor and closes it at priority 8.5', () => {
  const index = readFileSync(join(__dirname, '../server/index.ts'), 'utf8');
  expect(index).toMatch(/startStallMonitor\(/);
  expect(index).toMatch(/openStallLog\(dir\)/);
  expect(index).toMatch(/register\(\s*8\.5,\s*'Stall Stack Worker'/);
});
