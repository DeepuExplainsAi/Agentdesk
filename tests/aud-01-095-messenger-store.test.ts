import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { sealBlob, openBlob, MessengerStore, MESSENGER_TABLES } from '../server/messenger-store';

// Spec file 01 row 95 (AUD-01-095), slice A: the encrypted key store. Spec file 03 section 1.3: AES-256-GCM encrypted
// blobs in six tables (credentials singleton, ratchet keys by (type, id), echo guard, inbox, posts cache, meta).
it('the six tables match spec 03 section 1.3', () => {
  expect([...MESSENGER_TABLES]).toEqual([
    'credentials',
    'ratchet_keys',
    'echo_guard',
    'inbox',
    'posts_cache',
    'store_meta',
  ]);
});

it('a sealed blob opens with its key and is refused by another key or a tampered byte', () => {
  const key = randomBytes(32);
  const blob = sealBlob(key, Buffer.from('identity-secret'));
  expect(openBlob(key, blob).toString()).toBe('identity-secret');
  expect(() => openBlob(randomBytes(32), blob)).toThrow();
  const bad = Buffer.from(blob);
  bad[bad.length - 1] ^= 0xff;
  expect(() => openBlob(key, bad)).toThrow();
});

it('the store keeps credentials and ratchet keys encrypted, and the file holds no plaintext', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-messenger-'));
  const file = join(dir, 'messenger.db');
  const key = randomBytes(32);
  try {
    const store = new MessengerStore(file, key);
    store.putCredentials(Buffer.from('CRED-PLAINTEXT-MARKER'));
    store.putRatchetKey('identity', 'self', Buffer.from('RATCHET-PLAINTEXT-MARKER'));
    expect(store.getCredentials()!.toString()).toBe('CRED-PLAINTEXT-MARKER');
    expect(store.getRatchetKey('identity', 'self')!.toString()).toBe('RATCHET-PLAINTEXT-MARKER');
    expect(store.getRatchetKey('identity', 'missing')).toBeUndefined();
    store.close();

    const reopened = new MessengerStore(file, key);
    expect(reopened.getCredentials()!.toString()).toBe('CRED-PLAINTEXT-MARKER');
    reopened.close();

    const raw = readFileSync(file);
    expect(raw.includes(Buffer.from('CRED-PLAINTEXT-MARKER'))).toBe(false);
    expect(raw.includes(Buffer.from('RATCHET-PLAINTEXT-MARKER'))).toBe(false);

    const db = new DatabaseSync(file);
    const names = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((r: any) => r.name);
    db.close();
    expect(names).toEqual([...MESSENGER_TABLES].sort());
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a store opened with the wrong key cannot read the credentials', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-messenger-key-'));
  const file = join(dir, 'messenger.db');
  try {
    const store = new MessengerStore(file, randomBytes(32));
    store.putCredentials(Buffer.from('x'));
    store.close();
    const other = new MessengerStore(file, randomBytes(32));
    expect(() => other.getCredentials()).toThrow();
    other.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
