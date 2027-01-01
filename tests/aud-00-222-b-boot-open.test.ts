import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 00, row 222: the startup integrity check runs on a worker before the store opens, so a bad
// database is refused at boot. The live spinner window is the only part not run here.
it('refuses to open a database file that is not a valid database', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-boot-bad-'));
  writeFileSync(join(dir, 'agentdesk.db'), 'this is not a database file at all '.repeat(200));
  try {
    await expect(Store.open(dir)).rejects.toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('opens a valid database after the worker check and the store works', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-boot-ok-'));
  new Store(dir).close();
  try {
    const store = await Store.open(dir);
    store.put('agents', { id: 'a1', name: 'Ada' });
    expect(store.get<any>('agents', 'a1')?.name).toBe('Ada');
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('creates a store in a fresh folder', async () => {
  const dir = join(mkdtempSync(join(tmpdir(), 'ad-boot-new-')), 'data');
  try {
    const store = await Store.open(dir);
    store.put('agents', { id: 'a2', name: 'Bo' });
    expect(store.get<any>('agents', 'a2')?.name).toBe('Bo');
    store.close();
  } finally {
    rmSync(join(dir, '..'), { recursive: true, force: true });
  }
});

it('server boot awaits the verified open before the core is built', () => {
  const source = readFileSync(join(process.cwd(), 'server', 'index.ts'), 'utf8');
  // AUD-03-073-B moved the open into a try block; the verified open still comes before the core is built.
  expect(source).toContain('await Store.open(dir)');
  expect(source.indexOf('await Store.open(dir)')).toBeLessThan(source.indexOf('new Core(openedStore)'));
});
