import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  RUN_MARKER_HEARTBEAT_MS,
  RUN_MARKER_CRASH_LIMIT,
  createRunMarker,
  heartbeat,
  setLifecycle,
  requestQuit,
  recordCrash,
  markSleep,
  markWake,
  markOsShutdown,
  writeRunMarker,
  readRunMarker,
} from '../server/run-marker';

// AUD-03-071-A: the run marker. Schema version 1, atomic JSON. The heartbeat is written every 60 seconds at most;
// lifecycle moves Starting, Running, Quitting, Exited; up to 10 crash records of 3 cause levels are kept.
it('the heartbeat interval is 60 seconds and the crash record limit is 10', () => {
  expect(RUN_MARKER_HEARTBEAT_MS).toBe(60_000);
  expect(RUN_MARKER_CRASH_LIMIT).toBe(10);
});

it('a heartbeat updates the timestamp only once a minute has passed', () => {
  const m = createRunMarker('1.0.0', 1_000);
  expect(heartbeat(m, 30_000).heartbeatAt).toBe(1_000);
  expect(heartbeat(m, 61_000).heartbeatAt).toBe(61_000);
});

it('lifecycle moves starting, running, quitting, exited and refuses a backward move', () => {
  let m = createRunMarker('1.0.0', 0);
  m = setLifecycle(m, 'running');
  m = requestQuit(m, 'session-end');
  expect(m.lifecycle).toBe('quitting');
  expect(m.cleanQuitReason).toBe('session-end');
  m = setLifecycle(m, 'exited');
  expect(() => setLifecycle(m, 'running')).toThrow();
});

it('crash records keep the newest 10 and at most 3 cause levels each', () => {
  let m = createRunMarker('1.0.0', 0);
  for (let i = 0; i < 12; i++) m = recordCrash(m, { at: i, message: 'boom ' + i, causes: ['a', 'b', 'c', 'd', 'e'] });
  expect(m.crashRecords).toHaveLength(10);
  expect(m.crashRecords[0].message).toBe('boom 2');
  expect(m.crashRecords[9].causes).toEqual(['a', 'b', 'c']);
});

it('sleep and wake and an OS shutdown are recorded as flags', () => {
  let m = createRunMarker('1.0.0', 0);
  m = markSleep(m);
  expect(m).toMatchObject({ osSleeping: true, osSlept: true });
  m = markWake(m);
  expect(m.osSleeping).toBe(false);
  expect(markOsShutdown(m).osShutdown).toBe(true);
});

it('writes atomically and reads back the same marker', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-run-marker-'));
  try {
    const file = join(dir, 'run-marker.json');
    const m = setLifecycle(createRunMarker('1.0.0', 5), 'running');
    writeRunMarker(file, m);
    expect(readRunMarker(file)).toEqual(m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
