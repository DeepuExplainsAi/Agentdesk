import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { actors } from '../server/request-context';
import type { Identity } from '../server/auth';
import { registerVaultCommands } from '../server/vault-commands';
import { readFileSync as readSource } from 'node:fs';

// Spec file 03 row 084 (AUD-03-084), slice B: the personal vault commands. The vault is sealed in the secret store. A list never
// returns a password, a TOTP seed, a security code, or a full card number; it returns the card's last four digits only.
const owner = { id: 'user-owner', role: 'owner', agentIds: [] } as unknown as Identity;
const member = { id: 'user-member', role: 'member', agentIds: [] } as unknown as Identity;
let core: Core, dir: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-vault-cmd-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  registerVaultCommands(core, secrets);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const login = { origin: 'https://bank.example.test', username: 'ada', password: 'VAULT-PASSWORD-0008', totpSeed: 'TOTP-SEED-0009' };
const card = {
  label: 'Everyday',
  cardholderName: 'Ada L',
  cardNumber: '4111111111111111',
  expiryMonth: 7,
  expiryYear: 2030,
  securityCode: '737',
};

it('a saved web login is listed without its password or TOTP seed', async () => {
  await actors.run(owner, () => core.execute('vault.add', { collection: 'webLogins', record: login }));
  const list = await actors.run(owner, () => core.execute('vault.list', { collection: 'webLogins' }));
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({ origin: 'https://bank.example.test', username: 'ada' });
  expect(JSON.stringify(list)).not.toMatch(/VAULT-PASSWORD|TOTP-SEED/);
});

it('a card is listed with its last four digits and no security code or full number', async () => {
  await actors.run(owner, () => core.execute('vault.add', { collection: 'paymentCards', record: card }));
  const list = await actors.run(owner, () => core.execute('vault.list', { collection: 'paymentCards' }));
  expect(list[0]).toMatchObject({ label: 'Everyday', cardLast4: '1111' });
  expect(JSON.stringify(list)).not.toMatch(/4111111111111111|737/);
});

it('the vault is sealed in the secret store and not in plaintext on disk', async () => {
  await actors.run(owner, () => core.execute('vault.add', { collection: 'webLogins', record: login }));
  expect(secrets.get('personal-vault')).toContain('VAULT-PASSWORD-0008');
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isFile()) expect(readFileSync(path).includes('VAULT-PASSWORD-0008')).toBe(false);
  }
});

it('refuses a non-https origin and a card number that is not 12 to 19 digits; a member is refused', async () => {
  await expect(
    actors.run(owner, () => core.execute('vault.add', { collection: 'webLogins', record: { ...login, origin: 'http://bank.example.test' } })),
  ).rejects.toThrow(/https/i);
  await expect(
    actors.run(owner, () => core.execute('vault.add', { collection: 'paymentCards', record: { ...card, cardNumber: '41111' } })),
  ).rejects.toThrow(/12 to 19/);
  await expect(actors.run(member, () => core.execute('vault.add', { collection: 'webLogins', record: login }))).rejects.toThrow(
    /administrator/i,
  );
});

it('removing an entry deletes it; the app entry registers the vault commands', async () => {
  const added = await actors.run(owner, () => core.execute('vault.add', { collection: 'webLogins', record: login }));
  await actors.run(owner, () => core.execute('vault.remove', { collection: 'webLogins', id: added.id }));
  expect(await actors.run(owner, () => core.execute('vault.list', { collection: 'webLogins' }))).toEqual([]);
  expect(readSource(new URL('../server/index.ts', import.meta.url), 'utf8')).toContain('registerVaultCommands(core, secrets);');
});
