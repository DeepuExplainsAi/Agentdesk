import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store, HIGHEST_SUPPORTED_MIGRATION } from '../server/db';
import { searchThreadTitles } from '../server/message-search-worker';

// Spec file 00 row 224 (AUD-00-224), slice B: Global Search also reaches thread titles. A trigram index over the thread
// projection title is kept by triggers (insert, rename, delete) and backfilled by migration 35. The same worker serves it.
let dir: string, store: Store;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-title-search-'));
  store = new Store(dir);
});
afterEach(() => {
  try {
    store.close();
  } catch {
    /* already closed in the old-database test */
  }
  rmSync(dir, { recursive: true, force: true });
});

const thread = (id: string, name: string) =>
  store.put('threads', { id, agentId: 'a1', name, archived: false, createdAt: 1 } as any);

it('the migration is supported and is version 35', () => {
  expect(HIGHEST_SUPPORTED_MIGRATION).toBe(35);
  expect(store.db.prepare('SELECT version FROM migrations WHERE version=35').get()).toBeDefined();
});

it('finds threads by title, follows renames, and drops deleted threads', async () => {
  thread('t-q', 'Quarterly review');
  thread('t-o', 'Onboarding notes');
  expect(await searchThreadTitles(join(dir, 'agentdesk.db'), 'Quarter', 10)).toEqual(['t-q']);
  thread('t-q', 'Annual planning');
  expect(await searchThreadTitles(join(dir, 'agentdesk.db'), 'Quarter', 10)).toEqual([]);
  expect(await searchThreadTitles(join(dir, 'agentdesk.db'), 'Annual', 10)).toEqual(['t-q']);
  store.remove('threads', 't-q');
  expect(await searchThreadTitles(join(dir, 'agentdesk.db'), 'Annual', 10)).toEqual([]);
});

it('an older database without the title index is migrated on open and its titles are searchable', async () => {
  thread('t-old', 'Legacy migration thread');
  store.db.exec(
    'DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version=35;',
  );
  store.close();
  store = new Store(dir);
  expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='thread_title_search'").get()).toBeDefined();
  expect(store.db.prepare('SELECT version FROM migrations WHERE version=35').get()).toBeDefined();
  expect(await searchThreadTitles(join(dir, 'agentdesk.db'), 'migration', 10)).toEqual(['t-old']);
});
