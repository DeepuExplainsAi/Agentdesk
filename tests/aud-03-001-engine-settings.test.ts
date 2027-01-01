import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Engine Settings" (AUD-03-001) and file 03 section 1 engine paragraph:
// normal synchronous durability, a 64 MiB negative cache budget, and a 2,000-frame automatic checkpoint
// that rises to 8,000 frames while the background checkpointer worker is active.
const pragma = (store: Store, name: string) => Object.values(store.db.prepare(`PRAGMA ${name}`).get() as object)[0];

it('opens with normal synchronous durability, a 65,536 KiB cache budget and a 2,000-frame checkpoint', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-engine-settings-'));
  const store = new Store(dir);
  try {
    expect(pragma(store, 'synchronous')).toBe(1);
    expect(pragma(store, 'cache_size')).toBe(-65536);
    expect(pragma(store, 'wal_autocheckpoint')).toBe(2000);
    expect(pragma(store, 'journal_mode')).toBe('wal');
    expect(pragma(store, 'foreign_keys')).toBe(1);
    expect(pragma(store, 'busy_timeout')).toBe(5000);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('the checkpoint threshold rises to 8,000 frames while the background checkpointer is active, and drops back on request', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-engine-worker-'));
  const store = new Store(dir);
  try {
    store.useWorkerCheckpoints(true);
    expect(pragma(store, 'wal_autocheckpoint')).toBe(8000);
    store.useWorkerCheckpoints(false);
    expect(pragma(store, 'wal_autocheckpoint')).toBe(2000);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
