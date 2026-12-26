import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { MessengerStore } from '../server/messenger-store';

// Spec file 01 row 95 (AUD-01-095), slice C: the messenger database is exclusively locked. A second open is refused
// while the first holds the lock; closing releases it; a lock left by a dead process is reclaimed.
it('a second open is refused while the first holds the lock, and a closed store releases it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-lock-'));
  const file = join(dir, 'm.db');
  const key = randomBytes(32);
  try {
    const first = new MessengerStore(file, key);
    expect(() => new MessengerStore(file, key)).toThrow(/locked/);
    first.close();
    expect(existsSync(file + '.lock')).toBe(false);
    const second = new MessengerStore(file, key);
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a lock left by a process that no longer exists is reclaimed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-stale-'));
  const file = join(dir, 'm.db');
  try {
    writeFileSync(file + '.lock', '2147483646');
    const store = new MessengerStore(file, randomBytes(32));
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
