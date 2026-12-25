import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { actors } from '../server/request-context';
import type { Identity } from '../server/auth';
import { registerPhoneLinkCommands } from '../server/phone-link-commands';

// Spec file 00 row 245 (AUD-00-245), slice H: the phone pairing commands. Status is open to any signed-in user. Pairing and
// revoke are administrator actions. The phone supplies its link key together with the six-digit code it shows.
const owner = { id: 'user-owner', role: 'owner', agentIds: [] } as unknown as Identity;
const member = { id: 'user-member', role: 'member', agentIds: [] } as unknown as Identity;
let core: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-phone-cmd-'));
  core = new Core(new Store(dir));
  registerPhoneLinkCommands(core, new Secrets(core.store));
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('status is unpaired before any pairing and nothing is stored', async () => {
  const status = await actors.run(owner, () => core.execute('phone.status', {}));
  expect(status).toEqual({ state: 'unpaired', linked: false });
});

it('an administrator starts pairing, the phone confirms with the code and its key, and the link is linked', async () => {
  const pairing = await actors.run(owner, () => core.execute('phone.pair.start', {}));
  expect(pairing.code).toMatch(/^\d{6}$/);
  expect(pairing.expiresAt).toBeGreaterThan(Date.now());
  await actors.run(owner, () => core.execute('phone.pair.confirm', { code: pairing.code, linkKey: 'phone-key-abcdef-1234' }));
  const status = await actors.run(owner, () => core.execute('phone.status', {}));
  expect(status).toEqual({ state: 'linked', linked: true });
});

it('a wrong code is refused and the link stays in pairing (same rule as the state machine)', async () => {
  const pairing = await actors.run(owner, () => core.execute('phone.pair.start', {}));
  const wrong = pairing.code === '000000' ? '111111' : '000000';
  await expect(
    actors.run(owner, () => core.execute('phone.pair.confirm', { code: wrong, linkKey: 'phone-key-abcdef-1234' })),
  ).rejects.toThrow(/invalid/i);
  const status = await actors.run(owner, () => core.execute('phone.status', {}));
  expect(status.state).toBe('pairing');
});

it('revoke moves a linked phone to revoked', async () => {
  const pairing = await actors.run(owner, () => core.execute('phone.pair.start', {}));
  await actors.run(owner, () => core.execute('phone.pair.confirm', { code: pairing.code, linkKey: 'phone-key-abcdef-1234' }));
  await actors.run(owner, () => core.execute('phone.revoke', {}));
  const status = await actors.run(owner, () => core.execute('phone.status', {}));
  expect(status).toEqual({ state: 'revoked', linked: false });
});

it('a member cannot start pairing or revoke, but can read status', async () => {
  await expect(actors.run(member, () => core.execute('phone.pair.start', {}))).rejects.toThrow(/administrator/i);
  await expect(actors.run(member, () => core.execute('phone.revoke', {}))).rejects.toThrow(/administrator/i);
  const status = await actors.run(member, () => core.execute('phone.status', {}));
  expect(status.state).toBe('unpaired');
});
