import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bootAttempt, bootReachedRunning, readStartAttempts } from '../server/start-attempts';

// AUD-03-072-B: each process start is counted on disk. Four starts that never reach running (three failures) need
// recovery; a start that reaches running clears the count.
it('four starts that never reach running need recovery', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-boot-accounting-'));
  try {
    const file = join(dir, 'start-attempts.json');
    let r = bootAttempt(file, '1.0.0', 1);
    for (let i = 2; i <= 4; i++) r = bootAttempt(file, '1.0.0', i);
    expect(r.recoveryNeeded).toBe(true);
    expect(readStartAttempts(file, '1.0.0').consecutiveBootFailures).toBe(3);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a start that reaches running clears the count on disk', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-boot-accounting-'));
  try {
    const file = join(dir, 'start-attempts.json');
    bootAttempt(file, '1.0.0', 1);
    bootAttempt(file, '1.0.0', 2);
    bootReachedRunning(file, '1.0.0');
    const s = readStartAttempts(file, '1.0.0');
    expect(s.consecutiveBootFailures).toBe(0);
    expect(s.lastKnownGoodAppVersion).toBe('1.0.0');
    expect(bootAttempt(file, '1.0.0', 3).recoveryNeeded).toBe(false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
