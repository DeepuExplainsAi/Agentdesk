import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { saveAccount, loadAccount, accountToken } from '../server/account-connectors';

// Spec file 03 row 170 (AUD-03-087), slice A: two connector stores. The source-hosting store keeps installed repository
// scopes and watch settings next to its sealed OAuth account and token JSON. The payment store keeps only its sealed
// merchant credential; it has no scopes and no watch settings.
const fresh = () => {
  const store = new Store(mkdtempSync(join(tmpdir(), 'ad-087a-')));
  return { store, secrets: new Secrets(store) };
};

it('the source-hosting store keeps scopes and watch settings; saving it does not change the payment store', () => {
  const { store, secrets } = fresh();
  saveAccount(store, secrets, 'source-hosting', 'acct-1', { accessToken: 'gh-SECRET-87', refreshToken: 'gh-r-87' }, {
    scopes: ['repo:status', 'pull_requests'],
    watchRepositories: ['acme/app'],
  });
  expect(loadAccount(store, 'source-hosting')).toMatchObject({
    accountId: 'acct-1',
    scopes: ['repo:status', 'pull_requests'],
    watchRepositories: ['acme/app'],
  });
  expect(loadAccount(store, 'payment')).toBeUndefined();
  expect(JSON.stringify(store.all('connectorSourceHosting'))).not.toContain('gh-SECRET-87');
  expect(accountToken(secrets, 'source-hosting')).toEqual({ accessToken: 'gh-SECRET-87', refreshToken: 'gh-r-87' });
});

it('the payment store holds a sealed credential only; scopes and watch settings are refused there', () => {
  const { store, secrets } = fresh();
  saveAccount(store, secrets, 'payment', 'merchant-1', { accessToken: 'pay-SECRET-87' }, {});
  expect(accountToken(secrets, 'payment')).toEqual({ accessToken: 'pay-SECRET-87' });
  expect(() =>
    saveAccount(store, secrets, 'payment', 'merchant-1', { accessToken: 'x' }, { scopes: ['read'] }),
  ).toThrow(/payment/i);
});

it('scopes are unique and at most 64; watched repositories are owner/name', () => {
  const { store, secrets } = fresh();
  expect(() =>
    saveAccount(store, secrets, 'source-hosting', 'a', { accessToken: 't' }, { scopes: ['x', 'x'] }),
  ).toThrow(/duplicate/i);
  expect(() =>
    saveAccount(store, secrets, 'source-hosting', 'a', { accessToken: 't' }, {
      scopes: Array.from({ length: 65 }, (_, i) => 's' + i),
    }),
  ).toThrow(/64/);
  expect(() =>
    saveAccount(store, secrets, 'source-hosting', 'a', { accessToken: 't' }, { watchRepositories: ['not a repo'] }),
  ).toThrow(/owner\/name/);
});
