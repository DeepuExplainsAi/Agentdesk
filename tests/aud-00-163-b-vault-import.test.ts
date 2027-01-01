import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerKnowledge } from '../server/knowledge';

// Spec file 00, row 163: the importer previews without secrets, then saves each row that has a password
// through the vault save command. Stored secrets are not in the vault metadata.
let c: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-vault-import-'));
  c = new Core(new Store(dir));
  registerKnowledge(c, new Secrets(c.store));
});
afterEach(() => {
  c.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const csv = 'url,username,password,name\nhttps://a.example,ann,hunter-A,Alpha\nhttps://b.example,bob,,Beta\n,cara,hunter-C,\n';
const mapping = { website: 0, username: 1, secret: 2, name: 3 };

it('previews the first rows and never returns a secret', async () => {
  const result = await c.execute('vault.importCsv', { text: csv, mapping, preview: true });
  expect(result.total).toBe(3);
  expect(result.preview[0]).toEqual({ name: 'Alpha', username: 'ann', website: 'https://a.example' });
  expect(JSON.stringify(result)).not.toContain('hunter');
});

it('imports the rows with a password and skips the rest', async () => {
  const result = await c.execute('vault.importCsv', { text: csv, mapping, preview: false });
  expect(result).toEqual({ imported: 2, skipped: 1 });
  const names = c.store
    .all<any>('vaultMetadata')
    .map((v) => v.name)
    .sort();
  // The row with no name and no website is named 'Imported item' (see shared/vault-csv.ts).
  expect(names).toEqual(['Alpha', 'Imported item']);
  for (const item of c.store.all<any>('vaultMetadata')) expect(JSON.stringify(item)).not.toContain('hunter');
});

it('refuses a mapping whose password column is not in the file', async () => {
  await expect(
    c.execute('vault.importCsv', { text: 'name\nAlpha\n', mapping: { name: 0, secret: 3 } }),
  ).rejects.toThrow(/password column/i);
});
