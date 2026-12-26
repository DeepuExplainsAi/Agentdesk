import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { VAULT_COLLECTIONS, VAULT_LIMIT_BYTES, vaultAdd, vaultList, vaultRemove } from '../server/personal-vault';

// Spec file 03 row 167 (AUD-03-084), slice A: the personal credential vault. Four typed collections (web logins, payment
// cards, billing contacts, API keys) in one sealed vault, schema version 1, capped at 4 MiB for the whole vault.
const fresh = () => {
  const store = new Store(mkdtempSync(join(tmpdir(), 'ad-084a-')));
  return { store, secrets: new Secrets(store) };
};

it('the vault has the four spec collections', () => {
  expect([...VAULT_COLLECTIONS]).toEqual(['webLogins', 'paymentCards', 'billingContacts', 'apiKeys']);
  expect(VAULT_LIMIT_BYTES).toBe(4 * 1024 * 1024);
});

it('a web login needs an https origin, a username and a password; it is stored sealed and listed back', () => {
  const { store, secrets } = fresh();
  const id = vaultAdd(store, secrets, 'webLogins', {
    origin: 'https://bank.example.test',
    username: 'ada',
    password: 'pw-SECRET-84',
    notes: '',
    allowedAgents: ['agent-1'],
  });
  expect(vaultList(secrets, 'webLogins').find((r: any) => r.id === id)?.password).toBe('pw-SECRET-84');
  expect(JSON.stringify(store.all('secrets'))).not.toContain('pw-SECRET-84');
  expect(() =>
    vaultAdd(store, secrets, 'webLogins', { origin: 'ftp://x.test', username: 'a', password: 'b', notes: '', allowedAgents: [] }),
  ).toThrow(/origin/i);
  expect(() =>
    vaultAdd(store, secrets, 'webLogins', { origin: 'https://x.test', username: 'a', password: '', notes: '', allowedAgents: [] }),
  ).toThrow(/password/i);
});

it('a payment card needs a 12 to 19 digit number, a month 1 to 12 and an existing billing contact when given', () => {
  const { store, secrets } = fresh();
  const contact = vaultAdd(store, secrets, 'billingContacts', {
    label: 'Home',
    fullName: 'Ada Lovelace',
    address: '1 Main St',
    city: 'London',
    region: 'LDN',
    postalCode: 'N1',
    country: 'GB',
    phone: '+44 000',
    email: 'ada@example.test',
  });
  const card = {
    label: 'Travel',
    cardholderName: 'Ada Lovelace',
    cardNumber: '4111111111111111',
    expiryMonth: 12,
    expiryYear: 2030,
    securityCode: '123',
    billingContactId: contact,
    autoFillGrants: [],
  };
  expect(vaultAdd(store, secrets, 'paymentCards', card)).toBeTruthy();
  expect(() => vaultAdd(store, secrets, 'paymentCards', { ...card, cardNumber: '4111-1111' })).toThrow(/card number/i);
  expect(() => vaultAdd(store, secrets, 'paymentCards', { ...card, expiryMonth: 13 })).toThrow(/month/i);
  expect(() => vaultAdd(store, secrets, 'paymentCards', { ...card, billingContactId: 'missing' })).toThrow(/billing contact/i);
});

it('an API key needs a label and a value; a record can be removed by identifier', () => {
  const { store, secrets } = fresh();
  const id = vaultAdd(store, secrets, 'apiKeys', { label: 'CI', keyValue: 'key-84', notes: '' });
  expect(() => vaultAdd(store, secrets, 'apiKeys', { label: '', keyValue: 'x', notes: '' })).toThrow(/label/i);
  expect(vaultList(secrets, 'apiKeys')).toHaveLength(1);
  vaultRemove(store, secrets, 'apiKeys', id);
  expect(vaultList(secrets, 'apiKeys')).toHaveLength(0);
});

it('the whole vault is refused above 4 MiB', () => {
  const { store, secrets } = fresh();
  const big = 'k'.repeat(3 * 1024 * 1024);
  vaultAdd(store, secrets, 'apiKeys', { label: 'one', keyValue: big, notes: '' });
  expect(() => vaultAdd(store, secrets, 'apiKeys', { label: 'two', keyValue: big, notes: '' })).toThrow(/4 MiB/i);
});
