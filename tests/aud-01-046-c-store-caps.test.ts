import { it, expect, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 00 row 144 (AUD-01-046): every database handle the store opens has trusted schema off
// and the 65,536-page maximum. The caps are applied on the store open path, not only in a helper.
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

it('applies trusted_schema OFF and the 65,536-page maximum when the store opens', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-db-caps-'));
  dirs.push(dir);
  const store = new Store(dir);
  try {
    const trusted = store.db.prepare('PRAGMA trusted_schema').get() as { trusted_schema: number };
    const maxPages = store.db.prepare('PRAGMA max_page_count').get() as { max_page_count: number };
    expect(trusted.trusted_schema).toBe(0);
    expect(maxPages.max_page_count).toBe(65536);
  } finally {
    store.close();
  }
});
