import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { actors } from '../server/request-context';
import type { Identity } from '../server/auth';
import { registerMessagingCredentialCommands } from '../server/messaging-credential-commands';
import { readFileSync as readSource } from 'node:fs';

// Spec file 03 row 079 (AUD-03-079), slice B: an administrator saves messaging credentials (bot token, app secret, signing
// secret, verify key). The read path returns the display name and the field names only; no value is ever returned.
const owner = { id: 'user-owner', role: 'owner', agentIds: [] } as unknown as Identity;
const member = { id: 'user-member', role: 'member', agentIds: [] } as unknown as Identity;
let core: Core, dir: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-msg-cred-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  registerMessagingCredentialCommands(core, secrets);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const save = (over: Record<string, unknown> = {}) => ({
  connectionId: 'conn-1',
  displayName: 'Team bot',
  credentials: { botToken: 'bot-TOKEN-VALUE-0005', signingSecret: 'sign-SECRET-0006' },
  ...over,
});

it('an administrator saves the credentials; the read returns the name and field names, never a value', async () => {
  await actors.run(owner, () => core.execute('messaging.credentials.save', save()));
  const read = await actors.run(owner, () => core.execute('messaging.credentials.get', { connectionId: 'conn-1' }));
  expect(read).toEqual({ connectionId: 'conn-1', displayName: 'Team bot', fields: ['botToken', 'signingSecret'] });
  expect(JSON.stringify(read)).not.toMatch(/TOKEN-VALUE|sign-SECRET/);
});

it('the values are sealed in the secret store and never written to the data folder in plaintext', async () => {
  await actors.run(owner, () => core.execute('messaging.credentials.save', save()));
  expect(secrets.get('messaging-cred-conn-1-botToken')).toBe('bot-TOKEN-VALUE-0005');
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isFile()) expect(readFileSync(path).includes('bot-TOKEN-VALUE-0005')).toBe(false);
  }
});

it('refuses an unknown credential field and a member caller', async () => {
  await expect(
    actors.run(owner, () => core.execute('messaging.credentials.save', save({ credentials: { password: 'x' } }))),
  ).rejects.toThrow();
  await expect(actors.run(member, () => core.execute('messaging.credentials.save', save()))).rejects.toThrow(
    /administrator/i,
  );
  expect(core.store.get('messagingCredentials', 'conn-1')).toBeUndefined();
});

it('the app entry registers the messaging credential commands', () => {
  const entry = readSource(new URL('../server/index.ts', import.meta.url), 'utf8');
  expect(entry).toContain('registerMessagingCredentialCommands(core, secrets);');
});
