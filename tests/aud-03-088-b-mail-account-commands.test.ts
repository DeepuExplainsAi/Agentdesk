import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { actors } from '../server/request-context';
import type { Identity } from '../server/auth';
import { registerMailAccountCommands } from '../server/mail-account-commands';
import { readFileSync as readSource } from 'node:fs';

// Spec file 03 row 088 (AUD-03-088), slice B: mail accounts through commands. Emails are case-insensitive and unique; ports are
// 1 to 65535; the password is sealed. The list never returns a password.
const owner = { id: 'user-owner', role: 'owner', agentIds: [] } as unknown as Identity;
const member = { id: 'user-member', role: 'member', agentIds: [] } as unknown as Identity;
let core: Core, dir: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-mail-cmd-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  registerMailAccountCommands(core, secrets);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const add = (over: Record<string, unknown> = {}) => ({
  email: 'Ada@Example.Test',
  displayName: 'Ada',
  imap: { host: 'imap.example.test', port: 993, tls: true },
  smtp: { host: 'smtp.example.test', port: 465, tls: true },
  password: 'MAIL-PASSWORD-VALUE-0011',
  ...over,
});

it('an administrator adds an account; the list shows the lowercase email and no password', async () => {
  await actors.run(owner, () => core.execute('mail.account.add', add()));
  const list = await actors.run(owner, () => core.execute('mail.account.list', {}));
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({ email: 'ada@example.test', displayName: 'Ada' });
  expect(JSON.stringify(list)).not.toMatch(/MAIL-PASSWORD-VALUE/);
  expect(secrets.get('mail-account-password-ada@example.test')).toBe('MAIL-PASSWORD-VALUE-0011');
});

it('the password is not written to the data folder in plaintext', async () => {
  await actors.run(owner, () => core.execute('mail.account.add', add()));
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isFile()) expect(readFileSync(path).includes('MAIL-PASSWORD-VALUE-0011')).toBe(false);
  }
});

it('refuses a duplicate email in another letter case, a port of 0, and a member', async () => {
  await actors.run(owner, () => core.execute('mail.account.add', add()));
  await expect(actors.run(owner, () => core.execute('mail.account.add', add({ email: 'ADA@example.test' })))).rejects.toThrow(
    /already exists/i,
  );
  await expect(
    actors.run(owner, () => core.execute('mail.account.add', add({ email: 'b@example.test', imap: { host: 'h', port: 0, tls: true } }))),
  ).rejects.toThrow(/port/i);
  await expect(actors.run(member, () => core.execute('mail.account.add', add({ email: 'c@example.test' })))).rejects.toThrow(
    /administrator/i,
  );
});

it('the app entry registers the mail account commands', () => {
  expect(readSource(new URL('../server/index.ts', import.meta.url), 'utf8')).toContain('registerMailAccountCommands(core, secrets);');
});
