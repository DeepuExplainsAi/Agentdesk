import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startRunMarker } from '../server/run-marker-service';
import { readRunMarker } from '../server/run-marker';

// AUD-01-007-B: the live run marker records OS sleep, wake and shutdown. Sleep sets sleeping and slept; wake clears
// sleeping but keeps slept; OS shutdown sets the shutdown flag.
function sched() {
  return { schedule: () => ({ clear: () => {} }) };
}

it('sleep sets sleeping and slept; wake clears sleeping and keeps slept', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-power-flags-'));
  try {
    const file = join(dir, 'run-marker.json');
    const svc = startRunMarker({ file, appVersion: '1.0.0', clock: () => 1, schedule: sched().schedule });
    svc.sleep();
    expect(readRunMarker(file)).toMatchObject({ osSleeping: true, osSlept: true });
    svc.wake();
    expect(readRunMarker(file)).toMatchObject({ osSleeping: false, osSlept: true });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an OS shutdown sets the shutdown flag before the quit is recorded', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-power-flags-'));
  try {
    const file = join(dir, 'run-marker.json');
    const svc = startRunMarker({ file, appVersion: '1.0.0', clock: () => 1, schedule: sched().schedule });
    svc.osShutdown();
    expect(readRunMarker(file)).toMatchObject({ osShutdown: true });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
