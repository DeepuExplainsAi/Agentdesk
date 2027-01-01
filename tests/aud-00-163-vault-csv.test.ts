import { it, expect } from 'vitest';
import {
  parseCsv,
  detectVaultColumns,
  previewVaultImport,
  rowsToVaultItems,
  VAULT_CSV_MAX_CHARACTERS,
  VAULT_CSV_MAX_ROWS,
} from '../shared/vault-csv';

// Spec file 00, row 163 (Vault CSV Password Importer Wizard): column mapping, preview, bulk ingestion.
it('parses quoted fields, escaped quotes, embedded newlines and CRLF', () => {
  const rows = parseCsv('name,secret\r\n"Acme, Inc","p""w"\r\n"multi\nline",x\r\n');
  expect(rows).toEqual([
    ['name', 'secret'],
    ['Acme, Inc', 'p"w'],
    ['multi\nline', 'x'],
  ]);
});

it('refuses an unterminated quote and an oversized input', () => {
  expect(() => parseCsv('a,"b')).toThrow(/quote/i);
  expect(() => parseCsv('a'.repeat(VAULT_CSV_MAX_CHARACTERS + 1))).toThrow(/too large/i);
  expect(VAULT_CSV_MAX_ROWS).toBe(1000);
});

it('detects common browser-export headers', () => {
  const map = detectVaultColumns(['url', 'username', 'password', 'name', 'note']);
  expect(map).toEqual({ name: 3, username: 1, secret: 2, website: 0, notes: 4 });
});

it('returns no mapping when there is no password column', () => {
  expect(detectVaultColumns(['name', 'username'])).toBeUndefined();
});

it('previews the first rows with the mapping applied', () => {
  const rows = parseCsv('url,username,password,name\nhttps://a.example,ann,s1,Alpha\nhttps://b.example,bob,s2,Beta\n');
  const map = detectVaultColumns(rows[0])!;
  const preview = previewVaultImport(rows.slice(1), map, 1);
  expect(preview).toEqual([{ name: 'Alpha', username: 'ann', website: 'https://a.example' }]);
});

it('builds login items and skips rows with no password, reporting the count', () => {
  const rows = parseCsv('name,username,password\nAlpha,ann,s1\nNoSecret,bob,\n,,s3\n');
  const map = detectVaultColumns(rows[0])!;
  const { items, skipped } = rowsToVaultItems(rows.slice(1), map);
  // A row with a password but no name takes the website, or 'Imported item' when there is none.
  expect(items.map((i) => i.name)).toEqual(['Alpha', 'Imported item']);
  expect(items[0]).toMatchObject({ kind: 'login', username: 'ann', secret: 's1' });
  expect(skipped).toBe(1);
});

it('refuses more rows than the import limit', () => {
  const body = Array.from({ length: VAULT_CSV_MAX_ROWS + 1 }, (_, i) => `n${i},u,p`).join('\n');
  const rows = parseCsv('name,username,password\n' + body);
  expect(() => rowsToVaultItems(rows.slice(1), { name: 0, username: 1, secret: 2 })).toThrow(
    /too many rows/i,
  );
});
