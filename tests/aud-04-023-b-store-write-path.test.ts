import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Store } from '../server/db';
import { BusyStateError } from '../server/busy-retry';

// Spec file 04 (Busy Lock Contention, Code 5, AUD-04-023-B): the store's write path maps a busy lock to the retryable busy
// state instead of a raw database error. The store is left intact and works again once the lock is released.
it('a store write that meets another connection holding the lock returns a retryable busy state', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-store-busy-'));
  const store = new Store(dir);
  const holder = new DatabaseSync(join(dir, 'agentdesk.db'));
  try {
    store.db.exec('PRAGMA busy_timeout = 20');
    holder.exec('BEGIN IMMEDIATE');
    let error: unknown;
    try {
      store.transaction(() => store.put('busyCheck', { id: 'x', value: 1 }));
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(BusyStateError);
    expect((error as BusyStateError).retryable).toBe(true);
    holder.exec('COMMIT');
    store.transaction(() => store.put('busyCheck', { id: 'y', value: 2 }));
    expect(store.get<any>('busyCheck', 'y')?.value).toBe(2);
    expect(store.get<any>('busyCheck', 'x')).toBeUndefined();
  } finally {
    try {
      holder.close();
    } catch {
      /* already closed */
    }
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
