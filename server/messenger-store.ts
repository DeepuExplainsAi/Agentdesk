// Spec file 01 row 95 (AUD-01-095), slice A: the encrypted linked-device messenger key store. Spec file 03 section 1.3:
// every value is an AES-256-GCM blob (iv 12 bytes | tag 16 bytes | ciphertext) sealed with the store key.
// Slice A: sealed key store. Slice B: TTL rules for the echo guard, inbox and posts cache. Slice C: exclusive lock.
// Slice D: identity and signed pre-key pairs. Open: one-time pre-keys (count not in spec), the ratchet session.
import {
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
} from 'node:crypto';
import { closeSync, openSync, readFileSync, rmSync, writeSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export const MESSENGER_TABLES = [
  'credentials',
  'ratchet_keys',
  'echo_guard',
  'inbox',
  'posts_cache',
  'store_meta',
] as const;

// Spec file 03 section 1.3: echo guard 24 h, inbound dedup inbox 30 min, published posts cache 7 days.
export const MESSENGER_TTL = {
  echoMs: 24 * 60 * 60 * 1000,
  inboxMs: 30 * 60 * 1000,
  postsMs: 7 * 24 * 60 * 60 * 1000,
} as const;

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

function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Exclusive lock: a second open is refused while the owner lives. A lock whose owner is gone is reclaimed. */
function acquireLock(path: string): void {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = openSync(path, 'wx');
      writeSync(fd, String(process.pid));
      closeSync(fd);
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      const owner = Number(readFileSync(path, 'utf8'));
      if (Number.isInteger(owner) && owner > 0 && processAlive(owner)) break;
      rmSync(path, { force: true });
    }
  }
  throw new Error('messenger store is locked by another process');
}

/**
 * Makes the identity key and the signed pre-key once (X25519), stored sealed as PKCS#8 DER under the (type, id) keys.
 * Later calls keep the same keys. Returns the public halves as SPKI DER.
 */
export function ensureIdentityKeys(store: MessengerStore): { identityPublic: Buffer; signedPreKeyPublic: Buffer } {
  const publicOf = (type: string) => {
    let der = store.getRatchetKey(type, 'self');
    if (!der) {
      der = generateKeyPairSync('x25519', {
        privateKeyEncoding: { type: 'pkcs8', format: 'der' },
        publicKeyEncoding: { type: 'spki', format: 'der' },
      }).privateKey as unknown as Buffer;
      store.putRatchetKey(type, 'self', der);
    }
    const priv = createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
    return createPublicKey(priv).export({ format: 'der', type: 'spki' }) as Buffer;
  };
  return { identityPublic: publicOf('identity'), signedPreKeyPublic: publicOf('signed-pre-key') };
}

export class MessengerStore {
  private readonly db: DatabaseSync;
  private readonly lockPath: string;

  constructor(
    file: string,
    private readonly key: Buffer,
  ) {
    this.lockPath = file + '.lock';
    acquireLock(this.lockPath);
    try {
      this.db = new DatabaseSync(file);
    } catch (error) {
      rmSync(this.lockPath, { force: true });
      throw error;
    }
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

  /** Outbound echo guard: remembers a sent message id for 24 hours. */
  rememberEcho(key: string, now: number): void {
    this.db
      .prepare('INSERT OR REPLACE INTO echo_guard (key, blob, expires_at) VALUES (?, ?, ?)')
      .run(key, sealBlob(this.key, Buffer.from(key)), now + MESSENGER_TTL.echoMs);
  }

  seenEcho(key: string, now: number): boolean {
    const row = this.db.prepare('SELECT expires_at FROM echo_guard WHERE key = ?').get(key) as
      | { expires_at: number }
      | undefined;
    return !!row && row.expires_at > now;
  }

  /** Inbound dedup: 'new' when the id is unseen or its 30-minute window has passed; otherwise 'duplicate'. */
  receiveInbound(key: string, now: number): 'new' | 'duplicate' {
    const row = this.db.prepare('SELECT expires_at FROM inbox WHERE key = ?').get(key) as
      | { expires_at: number }
      | undefined;
    if (row && row.expires_at > now) return 'duplicate';
    this.db
      .prepare('INSERT OR REPLACE INTO inbox (key, blob, handled, expires_at) VALUES (?, ?, 0, ?)')
      .run(key, sealBlob(this.key, Buffer.from(key)), now + MESSENGER_TTL.inboxMs);
    return 'new';
  }

  markHandled(key: string): void {
    this.db.prepare('UPDATE inbox SET handled = 1 WHERE key = ?').run(key);
  }

  /** True when the message was handled and its dedup window is still open. */
  isHandled(key: string, now: number): boolean {
    const row = this.db.prepare('SELECT handled, expires_at FROM inbox WHERE key = ?').get(key) as
      | { handled: number; expires_at: number }
      | undefined;
    return !!row && row.handled === 1 && row.expires_at > now;
  }

  cachePost(key: string, plain: Buffer, now: number): void {
    this.db
      .prepare('INSERT OR REPLACE INTO posts_cache (key, blob, expires_at) VALUES (?, ?, ?)')
      .run(key, sealBlob(this.key, plain), now + MESSENGER_TTL.postsMs);
  }

  getPost(key: string, now: number): Buffer | undefined {
    const row = this.db.prepare('SELECT blob, expires_at FROM posts_cache WHERE key = ?').get(key) as
      | { blob: Uint8Array; expires_at: number }
      | undefined;
    if (!row || row.expires_at <= now) return undefined;
    return openBlob(this.key, Buffer.from(row.blob));
  }

  /** Physically removes echo, inbox and post rows whose TTL has ended. Reads already ignore them. */
  sweepExpired(now: number): { echo: number; inbox: number; posts: number } {
    const echo = this.db.prepare('DELETE FROM echo_guard WHERE expires_at <= ?').run(now).changes;
    const inbox = this.db.prepare('DELETE FROM inbox WHERE expires_at <= ?').run(now).changes;
    const posts = this.db.prepare('DELETE FROM posts_cache WHERE expires_at <= ?').run(now).changes;
    return { echo: Number(echo), inbox: Number(inbox), posts: Number(posts) };
  }

  close(): void {
    this.db.close();
    rmSync(this.lockPath, { force: true });
  }
}
