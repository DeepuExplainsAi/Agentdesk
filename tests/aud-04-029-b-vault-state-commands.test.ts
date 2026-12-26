import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { actors } from '../server/request-context';
import type { Identity } from '../server/auth';
import { registerVaultCommands } from '../server/vault-commands';

// Spec file 04 (AUD-04-029-B): the Unreadable Vault state is reachable through commands. vault.state reports
// empty (nothing stored), ok or unreadable; vault.reset (administrator only) replaces the vault with an empty, readable one.
const owner = { id: 'user-owner', role: 'owner', agentIds: [] } as unknown as Identity;
const member = { id: 'user-member', role: 'member', agentIds: [] } as unknown as Identity;
const login = { origin: 'https://bank.example.test', username: 'ada', password: 'VAULT-PASSWORD-0029' };
let core: Core, dir: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-vault-state-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  registerVaultCommands(core, secrets);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('vault.state reports empty, then ok after an add', async () => {
  expect(await actors.run(owner, () => core.execute('vault.state', {}))).toEqual({ state: 'empty' });
  await actors.run(owner, () => core.execute('vault.add', { collection: 'webLogins', record: login }));
  expect(await actors.run(owner, () => core.execute('vault.state', {}))).toEqual({ state: 'ok' });
});

it('an unreadable vault is reported and listing says so', async () => {
  secrets.set('personal-vault', 'not json');
  expect(await actors.run(owner, () => core.execute('vault.state', {}))).toEqual({ state: 'unreadable' });
  await expect(
    actors.run(owner, () => core.execute('vault.list', { collection: 'webLogins' })),
  ).rejects.toThrow(/unreadable/i);
});

it('only an administrator can reset; the reset returns the vault to empty', async () => {
  secrets.set('personal-vault', 'not json');
  await expect(actors.run(member, () => core.execute('vault.reset', {}))).rejects.toThrow(/administrator/i);
  expect(await actors.run(owner, () => core.execute('vault.state', {}))).toEqual({ state: 'unreadable' });
  await actors.run(owner, () => core.execute('vault.reset', {}));
  // The reset writes a valid, empty vault, so it reads back as ok (not as unreadable).
  expect(await actors.run(owner, () => core.execute('vault.state', {}))).toEqual({ state: 'ok' });
  expect(await actors.run(owner, () => core.execute('vault.list', { collection: 'webLogins' }))).toEqual([]);
  await actors.run(owner, () => core.execute('vault.add', { collection: 'webLogins', record: login }));
  expect(await actors.run(owner, () => core.execute('vault.state', {}))).toEqual({ state: 'ok' });
});
