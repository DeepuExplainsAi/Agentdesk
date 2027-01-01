import { it, expect, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { clearSecretValues, redactSecrets } from '../server/secret-redaction';
import {
  WALLET_ENVELOPE_BYTES,
  saveWallet,
  loadWallet,
  recordPayment,
  setSpendGrant,
  setSpendPolicy,
} from '../server/crypto-wallet';

// Spec file 03 row 169 (AUD-03-086), slice A: the crypto token wallet. Owner identity keys are a sealed secret (registered
// for redaction like any credential). The ledger (delegated spend grant, spending policy rules, payment records) is one
// sealed envelope capped at 512 KiB; it holds no credentials, so it is read without being registered for redaction.
beforeEach(() => clearSecretValues());

const fresh = () => {
  const store = new Store(mkdtempSync(join(tmpdir(), 'ad-086a-')));
  return { store, secrets: new Secrets(store) };
};

it('the envelope is 512 KiB', () => {
  expect(WALLET_ENVELOPE_BYTES).toBe(512 * 1024);
});

it('owner keys are sealed and registered for redaction; the ledger is sealed and not registered', () => {
  const { store, secrets } = fresh();
  saveWallet(store, secrets, 'w1', { ownerPrivateKey: 'owner-key-SECRET-86', backupRecord: 'backup-86' });
  expect(JSON.stringify(store.all('secrets'))).not.toContain('owner-key-SECRET-86');
  expect(loadWallet(store, secrets, 'w1')?.ownerPrivateKey).toBe('owner-key-SECRET-86');
  expect(redactSecrets('key owner-key-SECRET-86')).toBe('key [redacted]');
  setSpendGrant(store, secrets, 'w1', { tokenAllowance: 500, expiresAt: 1_900_000_000_000 });
  expect(loadWallet(store, secrets, 'w1')?.grant).toEqual({ tokenAllowance: 500, expiresAt: 1_900_000_000_000 });
  expect(redactSecrets('allowance 500')).toBe('allowance 500');
});

it('a spend grant needs a non-negative allowance; policy rules and payment records are kept in order', () => {
  const { store, secrets } = fresh();
  saveWallet(store, secrets, 'w1', { ownerPrivateKey: 'k', backupRecord: 'b' });
  expect(() => setSpendGrant(store, secrets, 'w1', { tokenAllowance: -1, expiresAt: 1 })).toThrow(/allowance/);
  setSpendPolicy(store, secrets, 'w1', [
    { kind: 'per-payment-max', value: '25' },
    { kind: 'daily-max', value: '100' },
  ]);
  recordPayment(store, secrets, 'w1', { id: 'p1', amount: 10, status: 'in-flight', at: 1 });
  recordPayment(store, secrets, 'w1', { id: 'p1', amount: 10, status: 'settled', at: 2 });
  const loaded = loadWallet(store, secrets, 'w1');
  expect(loaded?.policy.map((r) => r.kind)).toEqual(['per-payment-max', 'daily-max']);
  expect(loaded?.payments).toEqual([{ id: 'p1', amount: 10, status: 'settled', at: 2 }]);
  expect(() => recordPayment(store, secrets, 'w1', { id: 'p2', amount: 1, status: 'maybe' as any, at: 3 })).toThrow(/status/);
});

it('the whole ledger is refused above 512 KiB', () => {
  const { store, secrets } = fresh();
  saveWallet(store, secrets, 'w1', { ownerPrivateKey: 'k', backupRecord: 'b' });
  const rules = Array.from({ length: 200 }, (_, i) => ({ kind: 'daily-max', value: 'v'.repeat(3000) + i }));
  expect(() => setSpendPolicy(store, secrets, 'w1', rules)).toThrow(/512 KiB/);
});
