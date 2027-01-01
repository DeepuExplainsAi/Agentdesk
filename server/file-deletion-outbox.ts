// Spec file 03 row 13 (AUD-03-013): drains the file deletion outbox. A file already gone is done; any other failure
// keeps the row and counts an attempt with its error text.
import type { Store } from './db';

/** Runs one drain pass. Returns how many queued files are settled (deleted or already gone). */
export function drainFileDeletions(store: Store, remove: (filePath: string) => void): number {
  let settled = 0;
  for (const row of store.fileDeletions()) {
    try {
      remove(row.filePath);
    } catch (error: any) {
      if (error?.code !== 'ENOENT') {
        store.recordFileDeletionAttempt(row.filePath, String(error?.message ?? error));
        continue;
      }
    }
    store.completeFileDeletion(row.filePath);
    settled += 1;
  }
  return settled;
}
