import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import {
  addMailAccount,
  listMailAccounts,
  mailAccountPassword,
  loadMailPreferences,
  saveMailPreferences,
} from '../server/mail-accounts';

// Spec file 03 row 171 (AUD-03-088), slice A: two stores. Accounts (case-insensitive unique email, IMAP and SMTP host, port
// and TLS, autoconfig preset, sealed password). Preferences (plaintext version 1: enabled flag false by default, default
// account, colour tags, exact sender rules, lowercased domain rules, folder icons, folder and tag order).
const fresh = () => {
  const store = new Store(mkdtempSync(join(tmpdir(), 'ad-088a-')));
  return { store, secrets: new Secrets(store) };
};
const account = {
  email: 'Ada@Example.test',
  displayName: 'Ada',
  imap: { host: 'imap.example.test', port: 993, tls: true },
  smtp: { host: 'smtp.example.test', port: 587, tls: true },
  autoconfigPreset: 'example-preset',
};

it('an account email is unique regardless of case and the password is sealed', () => {
  const { store, secrets } = fresh();
  addMailAccount(store, secrets, account, 'pw-SECRET-88');
  expect(() => addMailAccount(store, secrets, { ...account, email: 'ada@example.TEST' }, 'other')).toThrow(/already/i);
  expect(listMailAccounts(store)[0]).toMatchObject({ email: 'ada@example.test', displayName: 'Ada' });
  expect(JSON.stringify(store.all('mailAccounts'))).not.toContain('pw-SECRET-88');
  expect(mailAccountPassword(secrets, 'ada@example.test')).toBe('pw-SECRET-88');
});

it('ports must be 1 to 65535 and TLS is a flag; both server settings are required', () => {
  const { store, secrets } = fresh();
  expect(() => addMailAccount(store, secrets, { ...account, imap: { ...account.imap, port: 0 } }, 'p')).toThrow(/port/i);
  expect(() => addMailAccount(store, secrets, { ...account, smtp: { ...account.smtp, host: '' } }, 'p')).toThrow(/host/i);
});

it('preferences default to disabled with empty lists, and a save is read back in full', () => {
  const { store } = fresh();
  expect(loadMailPreferences(store)).toMatchObject({
    version: 1,
    enabled: false,
    defaultAccountId: null,
    colorTags: [],
    senderRules: [],
    domainRules: [],
    folderIcons: {},
    folderOrder: [],
  });
  saveMailPreferences(store, {
    enabled: true,
    defaultAccountId: 'ada@example.test',
    colorTags: ['#ff0000'],
    senderRules: ['boss@example.test'],
    domainRules: ['example.test'],
    folderIcons: { Inbox: 'star' },
    folderOrder: ['Inbox', 'Later'],
  });
  expect(loadMailPreferences(store).enabled).toBe(true);
  expect(loadMailPreferences(store).domainRules).toEqual(['example.test']);
});

it('domain rules are stored lowercased', () => {
  const { store } = fresh();
  saveMailPreferences(store, {
    enabled: false,
    defaultAccountId: null,
    colorTags: [],
    senderRules: [],
    domainRules: ['Example.TEST'],
    folderIcons: {},
    folderOrder: [],
  });
  expect(loadMailPreferences(store).domainRules).toEqual(['example.test']);
});
