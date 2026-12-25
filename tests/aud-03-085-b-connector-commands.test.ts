import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { actors } from '../server/request-context';
import type { Identity } from '../server/auth';
import { registerConnectorCommands } from '../server/password-connector-commands';
import { readFileSync as readSource } from 'node:fs';

// Spec file 03 row 085 (AUD-03-085), slice B: the three external password-manager connector slots. An administrator saves a slot;
// the read returns its settings and whether a service token is held, never the token itself.
const owner = { id: 'user-owner', role: 'owner', agentIds: [] } as unknown as Identity;
const member = { id: 'user-member', role: 'member', agentIds: [] } as unknown as Identity;
let core: Core, dir: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-connector-cmd-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  registerConnectorCommands(core, secrets);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const save = (over: Record<string, unknown> = {}) => ({
  slot: 'A',
  settings: {
    state: 'connected',
    vaultServerAddress: 'https://vault.example.test/',
    accountSelector: 'work-account',
    pipeName: 'agentdesk-vault-a',
  },
  token: 'SERVICE-TOKEN-VALUE-0010',
  ...over,
});

it('an administrator saves a slot; the read shows its settings and hasToken, never the token', async () => {
  await actors.run(owner, () => core.execute('passwordConnector.save', save()));
  const read = await actors.run(owner, () => core.execute('passwordConnector.get', { slot: 'A' }));
  expect(read).toMatchObject({
    state: 'connected',
    vaultServerAddress: 'https://vault.example.test',
    accountSelector: 'work-account',
    pipeName: 'agentdesk-vault-a',
    hasToken: true,
  });
  expect(JSON.stringify(read)).not.toMatch(/SERVICE-TOKEN-VALUE/);
});

it('the token is sealed and not in plaintext on disk', async () => {
  await actors.run(owner, () => core.execute('passwordConnector.save', save()));
  expect(secrets.get('password-connector-A-token')).toBe('SERVICE-TOKEN-VALUE-0010');
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isFile()) expect(readFileSync(path).includes('SERVICE-TOKEN-VALUE-0010')).toBe(false);
  }
});

it('refuses an unknown slot, an unsafe pipe name, and a member caller', async () => {
  await expect(actors.run(owner, () => core.execute('passwordConnector.save', save({ slot: 'D' })))).rejects.toThrow();
  await expect(
    actors.run(owner, () =>
      core.execute('passwordConnector.save', save({ settings: { ...save().settings, pipeName: '../evil' } })),
    ),
  ).rejects.toThrow(/pipe/i);
  await expect(actors.run(member, () => core.execute('passwordConnector.save', save()))).rejects.toThrow(/administrator/i);
});

it('the app entry registers the connector commands', () => {
  expect(readSource(new URL('../server/index.ts', import.meta.url), 'utf8')).toContain('registerConnectorCommands(core, secrets);');
});
