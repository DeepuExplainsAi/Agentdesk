import { safePath } from './safe-path';
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import type { Store } from './db';
import { recordAudit } from './audit';
import { currentActor } from './request-context';
import { registerSecretValue } from './secret-redaction';
// Spec file 03, row 007 (AUD-03-007-B): new secret records bind the owning table and the id in their AAD.
const SECRET_AAD_VERSION = 2;
const PROVIDER_ENVELOPE_BYTES = 64 * 1024;
const PROVIDER_ENVELOPE_PREFIX = /^(provider|pool)-/;
function secretAad(id: string): Buffer {
  return Buffer.from(`secrets\u0000${id}`, 'utf8');
}

export class Secrets {
  private key: Buffer;
  /** AUD-00-174: the 32-byte master key that seals stored row values (proxy passwords). A copy, so callers cannot change it. */
  rowSealKey(): Buffer {
    return Buffer.from(this.key);
  }
  constructor(readonly store: Store) {
    const desktopKey = process.env.AGENTDESK_DESKTOP_KEY;
    delete process.env.AGENTDESK_DESKTOP_KEY;
    if (desktopKey) {
      if (!/^[a-f0-9]{64}$/.test(desktopKey)) throw new Error('Invalid desktop key');
      this.key = Buffer.from(desktopKey, 'hex');
      return;
    }
    const path = safePath(store.dir, 'secret-storage.key');
    if (!existsSync(path))
      writeFileSync(path, Buffer.concat([Buffer.from('adk1'), randomBytes(32)]), {
        mode: 0o600,
        flag: 'wx',
      });
    chmodSync(path, 0o600);
    const bytes = readFileSync(path);
    if (bytes.length !== 36 || bytes.subarray(0, 4).toString() !== 'adk1')
      throw new Error('Secret key file is invalid');
    this.key = bytes.subarray(4);
  }
  set(id: string, value: string) {
    if (Buffer.byteLength(value) > 4 * 1024 * 1024) throw new Error('Secret is too large');
    // Spec file 03 row 159 (AUD-03-076-A): provider credential envelopes are capped at 64 KiB.
    if (PROVIDER_ENVELOPE_PREFIX.test(id) && Buffer.byteLength(value) > PROVIDER_ENVELOPE_BYTES)
      throw new Error('Provider credential envelope is too large');
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(secretAad(id));
    const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    this.store.put('secrets', {
      id,
      aad: SECRET_AAD_VERSION,
      iv: iv.toString('base64'),
      tag: cipher.getAuthTag().toString('base64'),
      data: data.toString('base64'),
    });
    // The record names the secret and the actor. The value is never written.
    recordAudit(this.store.db, {
      actor: currentActor()?.id || 'system',
      surface: 'secrets',
      action: 'secret.set',
      target: id,
      decision: 'allowed',
      outcome: 'stored encrypted',
    });
  }
  get(id: string): string | undefined {
    const value = this.getUnregistered(id);
    // Spec file 03 row 159 (AUD-03-076-B): every decrypted secret is registered for global redaction.
    if (value && value.length > 0) registerSecretValue(value);
    return value;
  }
  /** A decrypted value that is not registered for redaction. For records that hold no credentials (AUD-03-086). */
  getUnregistered(id: string): string | undefined {
    const row = this.store.get<any>('secrets', id);
    if (!row) return;
    const cipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(row.iv, 'base64'));
    // Records from before AUD-03-007-B carry no aad field and were sealed with the id alone.
    cipher.setAAD(row.aad === SECRET_AAD_VERSION ? secretAad(id) : Buffer.from(id));
    cipher.setAuthTag(Buffer.from(row.tag, 'base64'));
    const value = Buffer.concat([cipher.update(Buffer.from(row.data, 'base64')), cipher.final()]).toString(
      'utf8',
    );
    return value;
  }
  remove(id: string) {
    this.store.remove('secrets', id);
    recordAudit(this.store.db, {
      actor: currentActor()?.id || 'system',
      surface: 'secrets',
      action: 'secret.remove',
      target: id,
      decision: 'allowed',
      outcome: 'removed',
    });
  }
}
