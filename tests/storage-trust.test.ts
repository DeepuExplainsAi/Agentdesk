import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

it('applies migrations only in sequence and rolls back failed migrations without losing prior data', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-storage-order-'));
  let store: Store | undefined;
  try {
    store = new Store(dir);
    store.put('agents', { id: 'saved-agent', name: 'Preserved' });
    expect(() => store!.migrate(37, 'CREATE TABLE skipped_version(id TEXT)')).toThrow('sequence');
    expect(
      store.db.prepare("SELECT name FROM sqlite_master WHERE name='skipped_version'").get(),
    ).toBeUndefined();
    expect(() => store!.migrate(36, 'CREATE TABLE failed_version(id TEXT); INVALID SQL')).toThrow();
    expect(
      store.db.prepare("SELECT name FROM sqlite_master WHERE name='failed_version'").get(),
    ).toBeUndefined();
    expect(
      store.db
        .prepare('SELECT version FROM migrations ORDER BY version')
        .all()
        .map((r) => r.version),
    ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35]);
    store.close();
    store = new Store(dir);
    expect(store.get('agents', 'saved-agent')).toMatchObject({ name: 'Preserved' });
    store.migrate(36, 'CREATE TABLE correct_version(id TEXT)');
    expect(
      store.db
        .prepare('SELECT version FROM migrations ORDER BY version')
        .all()
        .map((r) => r.version),
    ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36]);
  } finally {
    store?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('fails closed on a corrupt database without replacing the original file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-corrupt-db-'));
  const path = join(dir, 'agentdesk.db');
  const original = Buffer.from('corrupted fixture database');
  try {
    writeFileSync(path, original);
    expect(() => new Store(dir)).toThrow();
    expect(readFileSync(path)).toEqual(original);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
