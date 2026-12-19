// Spec file 00 row 144 (AUD-01-046): trusted schema off and a 65,536-page maximum on every database handle.
import type { DatabaseSync } from 'node:sqlite';

export const MAX_PAGE_COUNT = 65536;

export function applyDatabaseCaps(db: DatabaseSync) {
  db.exec('PRAGMA trusted_schema = OFF');
  db.exec(`PRAGMA max_page_count = ${MAX_PAGE_COUNT}`);
}
