import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

// Spec file 00, row 264: a versioned, encrypted config file (AES-256-GCM). Written to a temp file and renamed
// into place, so a crash leaves the old file intact. The 32-byte master key is injected; deriving it from the
// OS keychain is not built here (live part).
export const CONFIG_VERSION = 1;

export class EncryptedConfigStore {
  constructor(
    private path: string,
    private key: Buffer,
  ) {
    if (key.length !== 32) throw new Error('Master key must be 32 bytes');
  }

  write(data: unknown) {
    const plain = Buffer.from(JSON.stringify({ version: CONFIG_VERSION, data }), 'utf8');
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const body = Buffer.concat([cipher.update(plain), cipher.final()]);
    const blob = Buffer.concat([iv, cipher.getAuthTag(), body]);
    const temp = this.path + '.tmp';
    writeFileSync(temp, blob, { mode: 0o600 });
    renameSync(temp, this.path);
  }

  read(): { version: number; data: unknown } | null {
    if (!existsSync(this.path)) return null;
    const blob = readFileSync(this.path);
    const iv = blob.subarray(0, 12);
    const tag = blob.subarray(12, 28);
    const body = blob.subarray(28);
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(body), decipher.final()]);
    const parsed = JSON.parse(plain.toString('utf8'));
    if (parsed.version > CONFIG_VERSION) throw new Error('Config file is from a newer version');
    return parsed;
  }
}
