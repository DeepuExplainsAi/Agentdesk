import { it, expect } from 'vitest';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { secureStoreUsable, desktopKey } from '../desktop/security';

it('the master key uses the OS secure store, and Linux basic_text storage is refused', () => {
  expect(secureStoreUsable({ platform: 'linux', encryptionAvailable: true, backend: 'basic_text' })).toBe(false);
  expect(secureStoreUsable({ platform: 'linux', encryptionAvailable: true, backend: 'gnome_libsecret' })).toBe(true);
  expect(secureStoreUsable({ platform: 'darwin', encryptionAvailable: true, backend: 'keychain' })).toBe(true);
  expect(secureStoreUsable({ platform: 'win32', encryptionAvailable: true, backend: 'dpapi' })).toBe(true);
  expect(secureStoreUsable({ platform: 'win32', encryptionAvailable: false, backend: 'dpapi' })).toBe(false);
});

it('no master key is written when the secure store is refused', () => {
  const root = mkdtempSync(join(tmpdir(), 'ad-r21-13-'));
  const key = desktopKey(root, {
    available: () => secureStoreUsable({ platform: 'linux', encryptionAvailable: true, backend: 'basic_text' }),
    encrypt: (s) => Buffer.from(s),
    decrypt: (b) => b.toString(),
  });
  expect(key).toBeUndefined();
  expect(existsSync(join(root, 'master-key.sealed'))).toBe(false);
});
