import { it, expect } from 'vitest';
import { StatementCache } from '../server/statement-cache';
import { Store } from '../server/db';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Spec file 00, row 260 (Relational Database Core): a prepared-statement LRU cache. A hit returns the same
// statement and refreshes its recency; past capacity the least recently used statement is dropped.
it('returns the same statement for the same SQL and reuses it', () => {
  let prepared = 0;
  const cache = new StatementCache<string>(2, (sql) => (prepared++, `stmt:${sql}`));
  expect(cache.get('select 1')).toBe('stmt:select 1');
  expect(cache.get('select 1')).toBe('stmt:select 1');
  expect(prepared).toBe(1);
});

it('evicts the least recently used statement past capacity and refreshes on a hit', () => {
  let prepared = 0;
  const cache = new StatementCache<string>(2, (sql) => (prepared++, sql));
  cache.get('a');
  cache.get('b');
  cache.get('a'); // a is now most recent
  cache.get('c'); // evicts b
  expect(cache.size).toBe(2);
  expect(prepared).toBe(3);
  cache.get('a');
  expect(prepared).toBe(3);
  cache.get('b');
  expect(prepared).toBe(4);
});

it('refuses a capacity that is not a positive whole number', () => {
  expect(() => new StatementCache<string>(0, (s) => s)).toThrow(/positive/i);
  expect(() => new StatementCache<string>(1.5, (s) => s)).toThrow(/positive/i);
});

it('the store exposes the cache, so repeated SQL reuses one prepared statement', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-stmt-cache-'));
  const store = new Store(dir);
  try {
    const first = store.statements.get('SELECT COUNT(*) AS n FROM documents');
    expect(store.statements.get('SELECT COUNT(*) AS n FROM documents')).toBe(first);
    expect((first.get() as { n: number }).n).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
