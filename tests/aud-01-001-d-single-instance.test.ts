import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { acquirePrimaryLock } from '../server/single-instance';

// Spec file 01, section 2 item 5: only one running process owns the primary data directory lock. A secondary
// launch forwards its arguments over the lock to the running primary. This test uses a lock file in a temp folder.
it('the first process takes the lock; a second process is refused and gets the owner', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-lock-'));
  try {
    const first = acquirePrimaryLock(dir, { pid: 111 });
    expect(first.primary).toBe(true);
    const second = acquirePrimaryLock(dir, { pid: 222, isAlive: () => true });
    expect(second.primary).toBe(false);
    expect(second.ownerPid).toBe(111);
    first.release();
    const third = acquirePrimaryLock(dir, { pid: 333 });
    expect(third.primary).toBe(true);
    third.release();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a lock left by a process that no longer exists is taken over', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-lock-stale-'));
  try {
    const dead = acquirePrimaryLock(dir, { pid: 999999, isAlive: () => true });
    expect(dead.primary).toBe(true);
    // Simulate the owner exiting without releasing (crash): the liveness check reports it gone.
    const next = acquirePrimaryLock(dir, { pid: 444, isAlive: () => false });
    expect(next.primary).toBe(true);
    next.release();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a secondary launch hands its arguments to the primary', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-lock-args-'));
  try {
    const owner = acquirePrimaryLock(dir, { pid: 1 });
    const secondary = acquirePrimaryLock(dir, { pid: 2, isAlive: () => true });
    expect(secondary.primary).toBe(false);
    secondary.forward(['agentdesk://invite/' + 'a'.repeat(64)]);
    expect(owner.takeForwarded()).toEqual([['agentdesk://invite/' + 'a'.repeat(64)]]);
    expect(owner.takeForwarded()).toEqual([]);
    owner.release();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
