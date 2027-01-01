import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createCipheriv, randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EncryptedConfigStore } from '../server/encrypted-config';

// Spec file 00, row 264 (Atomic Encrypted Preference & Credential Store Suite): versioned config files,
// encrypted at rest, written atomically. The master key is injected; deriving it from the OS keychain is
// the live part and is not in this test.
const key = Buffer.alloc(32, 9);
it('round-trips a versioned config and keeps the plaintext out of the file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-enc-cfg-'));
  try {
    const store = new EncryptedConfigStore(join(dir, 'prefs.bin'), key);
    store.write({ theme: 'dark', token: 'sk-secret-value' });
    expect(store.read()).toEqual({ version: 1, data: { theme: 'dark', token: 'sk-secret-value' } });
    const raw = readFileSync(join(dir, 'prefs.bin'), 'utf8');
    expect(raw).not.toContain('sk-secret-value');
    expect(raw).not.toContain('dark');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('refuses to read with the wrong key and leaves no temp file after a write', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-enc-cfg2-'));
  try {
    const path = join(dir, 'prefs.bin');
    new EncryptedConfigStore(path, key).write({ a: 1 });
    expect(() => new EncryptedConfigStore(path, Buffer.alloc(32, 1)).read()).toThrow();
    expect(readdirSync(dir).filter((n) => n.endsWith('.tmp'))).toEqual([]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('refuses a key that is not 32 bytes and a file from a newer version', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-enc-cfg3-'));
  try {
    expect(() => new EncryptedConfigStore(join(dir, 'x'), Buffer.alloc(16))).toThrow(/32 bytes/);
    const path = join(dir, 'newer.bin');
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const body = Buffer.concat([cipher.update(JSON.stringify({ version: 2, data: {} })), cipher.final()]);
    writeFileSync(path, Buffer.concat([iv, cipher.getAuthTag(), body]));
    expect(() => new EncryptedConfigStore(path, key).read()).toThrow(/newer version/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
