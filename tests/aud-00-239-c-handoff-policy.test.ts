import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { requestHandoffSecret, startSecretHandoffServer } from '../server/secret-handoff';
import { handoffPolicy, registerHandoffItem } from '../server/secret-handoff-policy';

// Spec file 00 row 656 (AUD-00-239), slice C: the handoff serves only paired extension devices, and only the items that were
// registered for handoff. A stored secret that was never registered is not handed out, even to a paired device.
let dir: string, store: Store, secrets: Secrets, server: { close: () => Promise<void> } | undefined;
const path = () => join(dir, 'handoff.sock');
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-handoff-'));
  store = new Store(dir);
  secrets = new Secrets(store);
});
afterEach(async () => {
  await server?.close();
  server = undefined;
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

// A device record check: the extension service throws for an unknown token and returns a device for a known one.
const extension = {
  device(token: string) {
    if (token !== 'paired-device-token') throw new Error('Extension authentication required');
    return { id: 'dev-1' };
  },
};

it('a token is paired only when the extension service knows it', () => {
  const policy = handoffPolicy(extension, store, secrets);
  expect(policy.isPaired('paired-device-token')).toBe(true);
  expect(policy.isPaired('unknown-token')).toBe(false);
  expect(policy.isPaired('')).toBe(false);
});

it('a stored secret that was not registered for handoff is not returned', () => {
  secrets.set('vault-secret-1', 'do-not-hand-out');
  const policy = handoffPolicy(extension, store, secrets);
  expect(policy.lookup('vault-secret-1')).toBeUndefined();
});

it('a registered item is returned, and the socket serves it only to a paired device', async () => {
  secrets.set('login-secret-1', 'hunter2-handoff');
  registerHandoffItem(store, 'login-1', 'login-secret-1');
  const policy = handoffPolicy(extension, store, secrets);
  server = await startSecretHandoffServer({ path: path(), isPaired: policy.isPaired, lookup: policy.lookup });
  await expect(requestHandoffSecret({ path: path(), id: 'login-1', token: 'unknown-token' })).rejects.toThrow(
    /not paired/i,
  );
  await expect(requestHandoffSecret({ path: path(), id: 'missing', token: 'paired-device-token' })).rejects.toThrow(
    /not found/i,
  );
  expect(await requestHandoffSecret({ path: path(), id: 'login-1', token: 'paired-device-token' })).toBe('hunter2-handoff');
});
