import { randomBytes } from 'node:crypto';
import {
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  mkdirSync,
} from 'node:fs';
import { join } from 'node:path';
/**
 * The master key may only live in the OS secure store. Linux basic_text is a plaintext backend
 * and is refused even when encryption reports available.
 */
export function secureStoreUsable(input: {
  platform: string;
  encryptionAvailable: boolean;
  backend: string;
}): boolean {
  return input.encryptionAvailable && (input.platform !== 'linux' || input.backend !== 'basic_text');
}

export type Keyring = {
  available: () => boolean;
  encrypt: (s: string) => Buffer;
  decrypt: (b: Buffer) => string;
};
/** Never downgrade a previously sealed workspace to a newly generated key. */
export function desktopKey(root: string, keyring: Keyring): string | undefined {
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const sealed = join(root, 'master-key.sealed'),
    legacy = join(root, 'secret-storage.key');
  if (existsSync(sealed)) {
    if (!keyring.available())
      throw Error('System keyring is locked; unlock it before opening this workspace');
    const key = keyring.decrypt(readFileSync(sealed));
    if (!/^[a-f0-9]{64}$/.test(key)) throw Error('Invalid sealed workspace key');
    return key;
  }
  if (!keyring.available()) return undefined;
  const previous = existsSync(legacy) ? readFileSync(legacy) : undefined;
  if (previous && (previous.length !== 36 || previous.subarray(0, 4).toString() !== 'adk1'))
    throw Error('Invalid legacy workspace key');
  const key = (previous?.subarray(4) || randomBytes(32)).toString('hex'),
    bytes = keyring.encrypt(key);
  if (keyring.decrypt(bytes) !== key) throw Error('System keyring roundtrip failed');
  writeFileSync(sealed + '.partial', bytes, { mode: 0o600, flag: 'wx' });
  renameSync(sealed + '.partial', sealed);
  if (previous) unlinkSync(legacy);
  return key;
}
export function allowedNavigation(target: string, base: string) {
  try {
    return (
      new URL(target).origin === new URL(base).origin &&
      new URL(target).pathname === '/' &&
      !new URL(target).username &&
      !new URL(target).password
    );
  } catch {
    return false;
  }
}

export function linuxAutoStart(configDir: string, executable: string, enabled?: boolean) {
  const dir = join(configDir, 'autostart'),
    path = join(dir, 'agentdesk.desktop');
  if (enabled !== undefined) {
    if (enabled) {
      if (/[\r\n\0]/.test(executable)) throw Error('Invalid executable');
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const quoted = '"' + executable.replace(/[\\"`$]/g, (c) => '\\' + c) + '"';
      writeFileSync(
        path,
        `[Desktop Entry]\nType=Application\nName=AgentDesk\nExec=${quoted}\nTerminal=false\n`,
        { mode: 0o600 },
      );
    } else if (existsSync(path)) unlinkSync(path);
  }
  return existsSync(path);
}
