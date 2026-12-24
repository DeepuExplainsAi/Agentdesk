import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCipheriv, randomBytes } from 'node:crypto';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';

// Spec file 03, row 007: the secret AAD binds the owning table and the row id. Records written before this change
// (no aad field, AAD = id) must still open; new records carry aad: 2 and bind "secrets" and the id.
function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'ad-secret-aad-'));
  const store = new Store(dir);
  return { store, secrets: new Secrets(store), dir };
}

it('round-trips a new secret and marks the record with aad 2', () => {
  const { store, secrets } = setup();
  secrets.set('api-key-a', 'value-one');
  expect(secrets.get('api-key-a')).toBe('value-one');
  expect(store.get<any>('secrets', 'api-key-a').aad).toBe(2);
  store.db.close();
});

it('still opens a record written with the old id-only AAD', () => {
  const { store, secrets } = setup();
  // The key is read from the same file the Secrets instance loaded.
  const key = (secrets as unknown as { key: Buffer }).key;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from('legacy-id'));
  const data = Buffer.concat([cipher.update('old-value', 'utf8'), cipher.final()]);
  store.put('secrets', {
    id: 'legacy-id',
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  });
  expect(secrets.get('legacy-id')).toBe('old-value');
  store.db.close();
});

it('refuses a new secret row that is moved to another id', () => {
  const { store, secrets } = setup();
  secrets.set('source-id', 'moved-value');
  const row = store.get<any>('secrets', 'source-id');
  store.put('secrets', { ...row, id: 'target-id' });
  expect(() => secrets.get('target-id')).toThrow();
  store.db.close();
});
