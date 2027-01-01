import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 04 (AUD-04-025-C): reads outside a transaction run on a read connection. A read that meets a lost
// handle (SQLite codes 8 and 776) reopens that connection and runs once more. Reads inside a transaction stay on
// the write connection, so they see the rows that transaction wrote.
let dir: string;
let store: Store;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-04025c-'));
  store = new Store(dir);
});
afterEach(() => {
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('a read outside a transaction returns committed rows', () => {
  store.put('notes', { id: 'n1', text: 'hello' });
  expect(store.get<{ text: string }>('notes', 'n1')?.text).toBe('hello');
  expect(store.all<{ id: string }>('notes').map((n) => n.id)).toEqual(['n1']);
});

it('a read inside a transaction sees the rows that transaction wrote', () => {
  store.transaction(() => {
    store.put('notes', { id: 'n2', text: 'inside' });
    expect(store.get<{ text: string }>('notes', 'n2')?.text).toBe('inside');
  });
});

it('a read that meets a lost handle reopens the read connection and runs once more', () => {
  let calls = 0;
  const out = store.read(() => {
    calls++;
    if (calls === 1) throw Object.assign(new Error('attempt to write a readonly database'), { errcode: 8 });
    return 'ok';
  });
  expect(out).toBe('ok');
  expect(calls).toBe(2);
});

it('any other read error passes through unchanged', () => {
  expect(() =>
    store.read(() => {
      throw new Error('boom');
    }),
  ).toThrow('boom');
});
