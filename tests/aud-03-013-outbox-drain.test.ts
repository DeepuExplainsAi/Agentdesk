import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { drainFileDeletions } from '../server/file-deletion-outbox';

// Spec file 03 row 13 (AUD-03-013): the outbox drains by deleting each file. A file already gone is done; any other
// failure keeps the row and counts an attempt.
it('deletes queued files, treats a missing file as done, and keeps a failed file with its attempt', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-drain-'));
  const store = new Store(dir);
  try {
    const present = join(dir, 'present.bin');
    const locked = join(dir, 'locked.bin');
    writeFileSync(present, 'x');
    writeFileSync(locked, 'y');
    store.enqueueFileDeletion(present, 1);
    store.enqueueFileDeletion(join(dir, 'missing.bin'), 2);
    store.enqueueFileDeletion(locked, 3);
    const removed = drainFileDeletions(store, (path) => {
      if (path === locked) throw Object.assign(new Error('busy'), { code: 'EBUSY' });
      rmSync(path);
    });
    expect(removed).toBe(2);
    expect(existsSync(present)).toBe(false);
    expect(store.fileDeletions().map((r) => [r.filePath, r.attempts, r.lastError])).toEqual([[locked, 1, 'busy']]);
    expect(drainFileDeletions(store, () => {})).toBe(1);
    expect(store.fileDeletions()).toEqual([]);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
