import { it, expect } from 'vitest';
import { vaultAdd, vaultList, vaultState, resetVault } from '../server/personal-vault';

// Spec file 04 (Vault Unreadable Recovery, AUD-04-029-A): when the sealed vault cannot be decrypted or parsed, its state is
// unreadable, listing says so in plain words, and a reset replaces only the vault value. Other secrets are untouched.
const fakeSecrets = (initial: Record<string, string> = {}) => {
  const values = new Map(Object.entries(initial));
  return {
    values,
    get: (id: string) => values.get(id),
    set: (id: string, text: string) => void values.set(id, text),
  } as any;
};

it('reports an empty vault before anything is stored, and ok after an add', () => {
  const secrets = fakeSecrets();
  expect(vaultState(secrets)).toBe('empty');
  vaultAdd({} as any, secrets, 'webLogins', { origin: 'https://example.com', username: 'a', password: 'p' });
  expect(vaultState(secrets)).toBe('ok');
});

it('reports a vault whose stored value does not parse as unreadable, and listing explains it', () => {
  const secrets = fakeSecrets({ 'personal-vault': 'not json' });
  expect(vaultState(secrets)).toBe('unreadable');
  expect(() => vaultList(secrets, 'webLogins')).toThrow('Vault is unreadable');
});

it('reports a decryption failure from the secret store as unreadable', () => {
  const secrets = {
    get: () => {
      throw new Error('decryption failed');
    },
    set: () => undefined,
  } as any;
  expect(vaultState(secrets)).toBe('unreadable');
});

it('a reset replaces the vault with an empty one and leaves other secrets untouched', () => {
  const secrets = fakeSecrets({ 'personal-vault': 'not json', 'provider-openai': 'keep-me' });
  resetVault(secrets);
  expect(vaultState(secrets)).toBe('ok');
  expect(vaultList(secrets, 'webLogins')).toEqual([]);
  expect(secrets.values.get('provider-openai')).toBe('keep-me');
});
