import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store, HIGHEST_SUPPORTED_MIGRATION } from '../server/db';
import { SCHEMA_MANIFEST, FTS_VIRTUAL_TABLES, BOOKKEEPING_TABLES } from '../server/schema-manifest';

// Spec file 00 row 260 (AUD-00-260), slice A: the migration runner's manifest. It is derived from the table rows that file 03
// already builds (one entry per migration in server/db.ts), not from a separate list. The test proves the manifest covers
// every migration in order, that every listed table exists after a fresh open, and that no table exists outside the manifest.
const fresh = () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-manifest-'));
  return { dir, store: new Store(dir) };
};

it('the manifest has one entry per migration, in order, from 1 to the supported maximum', () => {
  expect(SCHEMA_MANIFEST.map((e) => e.version)).toEqual(
    Array.from({ length: HIGHEST_SUPPORTED_MIGRATION }, (_, i) => i + 1),
  );
});

it('every table the manifest lists exists after a fresh open', () => {
  const { dir, store } = fresh();
  try {
    const present = new Set(
      (store.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((r) => r.name),
    );
    for (const entry of SCHEMA_MANIFEST)
      for (const table of [...entry.tables, ...(FTS_VIRTUAL_TABLES[entry.version] ?? [])])
        expect(present.has(table), `${table} from migration ${entry.version}`).toBe(true);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('no table exists outside the manifest, the bookkeeping table, or the search index shadow tables', () => {
  const { dir, store } = fresh();
  try {
    const listed = new Set<string>([
      ...SCHEMA_MANIFEST.flatMap((e) => e.tables),
      ...Object.values(FTS_VIRTUAL_TABLES).flat(),
      ...BOOKKEEPING_TABLES,
    ]);
    const shadow = (name: string) =>
      Object.values(FTS_VIRTUAL_TABLES)
        .flat()
        .some((fts) => name.startsWith(fts + '_') && ['_data', '_idx', '_content', '_docsize', '_config'].some((s) => name === fts + s));
    const unlisted = (store.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[])
      .map((r) => r.name)
      .filter((name) => !listed.has(name) && !shadow(name));
    expect(unlisted).toEqual([]);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
