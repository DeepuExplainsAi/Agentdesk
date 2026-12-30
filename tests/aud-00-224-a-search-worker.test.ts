import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { searchMessages, ftsMatchExpression } from '../server/message-search-worker';

// Spec file 00 row 224 and file 01 row 056 (AUD-00-224, AUD-01-056), slice A: conversation search runs off the main thread on a
// worker that opens the database read-only. The query is quoted term by term, so operator characters are plain text.
let dir: string, store: Store, path: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-search-'));
  store = new Store(dir);
  path = join(dir, 'agentdesk.db');
  store.db.exec('PRAGMA foreign_keys=OFF');
  const insert = store.db.prepare(
    'INSERT INTO thread_messages(thread_id, message_id, author_role, delivery_status, created_at, ordinal_position, content_json) VALUES (?,?,?,?,?,?,?)',
  );
  insert.run('t-1', 'm-1', 'user', 'delivered', '2026-01-01T00:00:00Z', 1, JSON.stringify({ text: 'the quarterly invoice is ready' }));
  insert.run('t-1', 'm-2', 'user', 'delivered', '2026-01-01T00:01:00Z', 2, JSON.stringify({ text: 'lunch plans for noon' }));
  insert.run('t-2', 'm-3', 'user', 'delivered', '2026-01-01T00:02:00Z', 1, JSON.stringify({ text: 'invoice reminder for Friday' }));
});
afterEach(() => {
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('finds the matching messages with their thread and message ids, and not the others', async () => {
  const hits = await searchMessages(path, 'invoice', 10);
  expect(hits.map((h) => h.messageId).sort()).toEqual(['m-1', 'm-3']);
  expect(hits.find((h) => h.messageId === 'm-3')?.threadId).toBe('t-2');
});

it('treats operator characters as plain text and returns no hits instead of an error', async () => {
  expect(await searchMessages(path, 'invoice" OR "x', 10)).toEqual([]);
  expect(await searchMessages(path, 'NEAR(invoice, lunch)', 10)).toEqual([]);
});

it('refuses an empty query and an unbounded limit; the limit caps the hits', async () => {
  // Input checks are synchronous, like the limit check below.
  expect(() => searchMessages(path, '   ', 10)).toThrow(/required/i);
  expect(() => searchMessages(path, 'invoice', 0)).toThrow(/limit/i);
  expect(await searchMessages(path, 'invoice', 1)).toHaveLength(1);
});

it('quotes each term so the expression is never a bare operator', () => {
  expect(ftsMatchExpression('alpha beta')).toBe('"alpha" "beta"');
  expect(ftsMatchExpression('say "hi"')).toBe('"say" """hi"""');
});
