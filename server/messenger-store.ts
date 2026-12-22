// Spec file 01 row 95 (AUD-01-095), slice A: the encrypted linked-device messenger key store. Spec file 03 section 1.3:
// every value is an AES-256-GCM blob (iv 12 bytes | tag 16 bytes | ciphertext) sealed with the store key.
// Open in this slice: exclusive file locking and the ratchet session logic (later slices).
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export const MESSENGER_TABLES = [
  'credentials',
  'ratchet_keys',
  'echo_guard',
  'inbox',
  'posts_cache',
  'store_meta',
] as const;

const IV_BYTES = 12;
const TAG_BYTES = 16;

export function sealBlob(key: Buffer, plain: Buffer): Buffer {
  if (key.length !== 32) throw new Error('messenger store key must be 32 bytes');
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

/** Throws when the key is wrong or any byte was changed (GCM authentication). */
export function openBlob(key: Buffer, blob: Buffer): Buffer {
  if (key.length !== 32) throw new Error('messenger store key must be 32 bytes');
  if (blob.length < IV_BYTES + TAG_BYTES) throw new Error('messenger blob is too short');
  const decipher = createDecipheriv('aes-256-gcm', key, blob.subarray(0, IV_BYTES));
  decipher.setAuthTag(blob.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([decipher.update(blob.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]);
}

export class MessengerStore {
  private readonly db: DatabaseSync;

  constructor(
    file: string,
    private readonly key: Buffer,
  ) {
    this.db = new DatabaseSync(file);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS credentials (id INTEGER PRIMARY KEY CHECK (id = 1), blob BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS ratchet_keys (type TEXT NOT NULL, id TEXT NOT NULL, blob BLOB NOT NULL, PRIMARY KEY (type, id));
      CREATE TABLE IF NOT EXISTS echo_guard (key TEXT PRIMARY KEY, blob BLOB NOT NULL, expires_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS inbox (key TEXT PRIMARY KEY, blob BLOB NOT NULL, handled INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS posts_cache (key TEXT PRIMARY KEY, blob BLOB NOT NULL, expires_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS store_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
    this.db
      .prepare('INSERT OR IGNORE INTO store_meta (key, value) VALUES (?, ?)')
      .run('schema_version', '1');
  }

  putCredentials(plain: Buffer): void {
    this.db
      .prepare('INSERT OR REPLACE INTO credentials (id, blob) VALUES (1, ?)')
      .run(sealBlob(this.key, plain));
  }

  getCredentials(): Buffer | undefined {
    const row = this.db.prepare('SELECT blob FROM credentials WHERE id = 1').get() as { blob: Uint8Array } | undefined;
    return row ? openBlob(this.key, Buffer.from(row.blob)) : undefined;
  }

  putRatchetKey(type: string, id: string, plain: Buffer): void {
    this.db
      .prepare('INSERT OR REPLACE INTO ratchet_keys (type, id, blob) VALUES (?, ?, ?)')
      .run(type, id, sealBlob(this.key, plain));
  }

  getRatchetKey(type: string, id: string): Buffer | undefined {
    const row = this.db.prepare('SELECT blob FROM ratchet_keys WHERE type = ? AND id = ?').get(type, id) as
      | { blob: Uint8Array }
      | undefined;
    return row ? openBlob(this.key, Buffer.from(row.blob)) : undefined;
  }

  close(): void {
    this.db.close();
  }
}
