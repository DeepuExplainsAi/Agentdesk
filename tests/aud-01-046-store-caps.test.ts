// Spec file 01 row 46 (AUD-01-046): the caps clause is already applied on the store open path (server/db.ts). Proof test: passes on first run (disclosed).
import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { MAX_PAGE_COUNT } from '../server/database-caps';

// Spec file 01 row 46 (AUD-01-046): every opened database runs with trusted schema off and the page cap set.
it('the store open path applies the database caps to every database it opens', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-store-caps-'));
  const store = new Store(dir);
  try {
    expect((store.db.prepare('PRAGMA trusted_schema').get() as any).trusted_schema).toBe(0);
    expect((store.db.prepare('PRAGMA max_page_count').get() as any).max_page_count).toBe(MAX_PAGE_COUNT);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
