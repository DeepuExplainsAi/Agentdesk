import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { requestHandoffSecret } from '../server/secret-handoff';
import { registerHandoffItem } from '../server/secret-handoff-policy';
import { startHandoffPipe, HANDOFF_POINTER_FILE } from '../server/secret-handoff-pipe';

// Spec file 00 row 656 (AUD-00-239), slice D: the handoff listens on a local socket inside the data folder. The path is written
// to an owner-only pointer file so the local CLI drivers can find it. This is the Unix-socket form; the Windows named pipe is
// the live part.
let dir: string, store: Store, secrets: Secrets, pipe: { path: string; close: () => Promise<void> } | undefined;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-handoff-pipe-'));
  store = new Store(dir);
  secrets = new Secrets(store);
});
afterEach(async () => {
  await pipe?.close();
  pipe = undefined;
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

const extension = {
  device(token: string) {
    if (token !== 'paired-device-token') throw new Error('Extension authentication required');
    return { id: 'dev-1' };
  },
};

it('the pointer file holds the socket path and is owner-only', async () => {
  pipe = await startHandoffPipe({ dataDir: dir, extension, store, secrets });
  const pointer = JSON.parse(readFileSync(join(dir, HANDOFF_POINTER_FILE), 'utf8'));
  expect(pointer.path).toBe(pipe.path);
  expect(pipe.path.startsWith(dir)).toBe(true);
  expect(statSync(join(dir, HANDOFF_POINTER_FILE)).mode & 0o777).toBe(0o600);
});

it('a driver that reads the pointer gets a registered item only with a paired token', async () => {
  secrets.set('login-secret-2', 'driver-visible-value');
  registerHandoffItem(store, 'login-2', 'login-secret-2');
  pipe = await startHandoffPipe({ dataDir: dir, extension, store, secrets });
  const { path } = JSON.parse(readFileSync(join(dir, HANDOFF_POINTER_FILE), 'utf8'));
  await expect(requestHandoffSecret({ path, id: 'login-2', token: 'bad-token' })).rejects.toThrow(/not paired/i);
  expect(await requestHandoffSecret({ path, id: 'login-2', token: 'paired-device-token' })).toBe('driver-visible-value');
});
