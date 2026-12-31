import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  START_ATTEMPTS_THRESHOLD,
  defaultStartAttempts,
  parseStartAttempts,
  beginBoot,
  markRunning,
  recordFailure,
  markOsShutdown,
  needsRecovery,
  readStartAttempts,
  writeStartAttempts,
} from '../server/start-attempts';

// AUD-03-072-A: the start attempts counter. Schema version 1, atomic JSON. Consecutive boot failures count up to a
// threshold of 3; a boot that reaches running resets the count and records the last known good version.
it('the threshold is 3 and a fresh state has no failures', () => {
  expect(START_ATTEMPTS_THRESHOLD).toBe(3);
  expect(defaultStartAttempts('1.0.0')).toMatchObject({ schemaVersion: 1, consecutiveBootFailures: 0, damagedDatabase: false });
});

it('a boot still starting when the next one begins counts as a failure', () => {
  let s = defaultStartAttempts('1.0.0');
  s = beginBoot(s, '1.0.0', 1); // never reaches running
  s = beginBoot(s, '1.0.0', 2); // previous start counted
  s = beginBoot(s, '1.0.0', 3); // and this one
  s = beginBoot(s, '1.0.0', 4);
  expect(s.consecutiveBootFailures).toBe(3);
  expect(needsRecovery(s)).toBe(true);
});

it('three failed boots need recovery and record the suspected loop version', () => {
  let s = defaultStartAttempts('1.0.0');
  s = markRunning(beginBoot(s, '1.0.0', 1), '1.0.0');
  for (let i = 0; i < 3; i++) s = recordFailure(beginBoot(s, '1.0.1', 10 + i), 'startup-failed');
  expect(s.consecutiveBootFailures).toBe(3);
  expect(s.lastFailureReason).toBe('startup-failed');
  expect(needsRecovery(s)).toBe(true);
  expect(s.suspectedLoopVersion).toBe('1.0.1');
});

it('a boot that reaches running resets the count and records the last known good version', () => {
  let s = defaultStartAttempts('1.0.0');
  s = recordFailure(beginBoot(s, '1.0.0', 1), 'startup-failed');
  s = markRunning(beginBoot(s, '1.0.0', 2), '1.0.0');
  expect(s.consecutiveBootFailures).toBe(0);
  expect(s.lastKnownGoodAppVersion).toBe('1.0.0');
  expect(needsRecovery(s)).toBe(false);
});

it('an OS shutdown during a boot is recorded and is not a failure', () => {
  let s = beginBoot(defaultStartAttempts('1.0.0'), '1.0.0', 1);
  s = markOsShutdown(s);
  expect(s.currentBoot?.osShutdown).toBe(true);
  s = beginBoot(s, '1.0.0', 2);
  expect(s.consecutiveBootFailures).toBe(0);
});

it('a corrupt or unknown-version file reads as the default state', () => {
  expect(parseStartAttempts('{not json', '1.0.0')).toMatchObject({ consecutiveBootFailures: 0 });
  expect(parseStartAttempts({ schemaVersion: 9 }, '1.0.0')).toMatchObject({ consecutiveBootFailures: 0 });
});

it('writes atomically and reads back the same state', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-start-attempts-'));
  try {
    const file = join(dir, 'start-attempts.json');
    const s = recordFailure(beginBoot(defaultStartAttempts('1.0.0'), '1.0.0', 5), 'crash');
    writeStartAttempts(file, s);
    expect(readStartAttempts(file, '1.0.0')).toEqual(s);
    expect(JSON.parse(readFileSync(file, 'utf8')).schemaVersion).toBe(1);
    writeFileSync(file, 'garbage');
    expect(readStartAttempts(file, '1.0.0').consecutiveBootFailures).toBe(0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
