import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startRunMarker } from '../server/run-marker-service';
import { readRunMarker } from '../server/run-marker';

// AUD-01-007-A: the run marker is kept live. A 60-second heartbeat is written while the app runs, and a clean
// quit records its reason and the exited state.
function fakeScheduler() {
  const timers: { fn: () => void; ms: number; cleared: boolean }[] = [];
  return {
    timers,
    schedule(fn: () => void, ms: number) {
      const t = { fn, ms, cleared: false };
      timers.push(t);
      return { clear: () => (t.cleared = true) };
    },
  };
}

it('starts in the running state and writes the marker file on start', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-run-service-'));
  try {
    const file = join(dir, 'run-marker.json');
    let now = 1_000;
    const sched = fakeScheduler();
    const svc = startRunMarker({ file, appVersion: '1.0.0', clock: () => now, schedule: sched.schedule });
    expect(readRunMarker(file)).toMatchObject({ lifecycle: 'running', heartbeatAt: 1_000 });
    expect(sched.timers[0].ms).toBe(60_000);
    now = 61_000;
    sched.timers[0].fn();
    expect(readRunMarker(file)!.heartbeatAt).toBe(61_000);
    svc.quit('update');
    expect(readRunMarker(file)).toMatchObject({ lifecycle: 'exited', cleanQuitReason: 'update' });
    expect(sched.timers[0].cleared).toBe(true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a crash is recorded with its cause chain', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-run-service-'));
  try {
    const file = join(dir, 'run-marker.json');
    const sched = fakeScheduler();
    const svc = startRunMarker({ file, appVersion: '1.0.0', clock: () => 5, schedule: sched.schedule });
    svc.crash(new Error('boom', { cause: new Error('root') }));
    const m = readRunMarker(file)!;
    expect(m.crashRecords).toHaveLength(1);
    expect(m.crashRecords[0].causes[1]).toContain('root');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
