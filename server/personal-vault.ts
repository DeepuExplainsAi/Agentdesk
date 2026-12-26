import { PublicError } from './public-error';
// Spec file 03 row 167 (AUD-03-084-A): the personal credential vault. One sealed JSON value (schema version 1) holding four
// typed collections. The whole vault is capped at 4 MiB (the per-secret cap in secrets.ts is the same size but applies to
// each secret, not the whole vault, and is checked again here).
import { randomUUID } from 'node:crypto';
import type { Store } from './db';
import type { Secrets } from './secrets';

export const VAULT_COLLECTIONS = ['webLogins', 'paymentCards', 'billingContacts', 'apiKeys'] as const;
export type VaultCollection = (typeof VAULT_COLLECTIONS)[number];
export const VAULT_LIMIT_BYTES = 4 * 1024 * 1024;
const VAULT_ID = 'personal-vault';
const SCHEMA_VERSION = 1;

type Vault = { schemaVersion: number } & Record<VaultCollection, Array<{ id: string } & Record<string, unknown>>>;

function emptyVault(): Vault {
  return { schemaVersion: SCHEMA_VERSION, webLogins: [], paymentCards: [], billingContacts: [], apiKeys: [] };
}

export const UNREADABLE_VAULT_TEXT = 'Vault is unreadable; reset the vault to continue';

/** AUD-04-029-A: a decryption failure, a value that does not parse, or another schema version all read as unreadable. */
function readVault(secrets: Secrets): Vault {
  let raw: string | undefined;
  try {
    raw = secrets.get(VAULT_ID);
  } catch {
    throw new PublicError(UNREADABLE_VAULT_TEXT);
  }
  if (raw === undefined) return emptyVault();
  try {
    const vault = JSON.parse(raw) as Vault;
    if (vault.schemaVersion !== SCHEMA_VERSION) throw new Error('Unsupported vault schema version');
    return vault;
  } catch {
    throw new PublicError(UNREADABLE_VAULT_TEXT);
  }
}

/** The vault state the screen shows: empty before anything is stored, ok, or unreadable. */
export function vaultState(secrets: Secrets): 'empty' | 'ok' | 'unreadable' {
  let raw: string | undefined;
  try {
    raw = secrets.get(VAULT_ID);
  } catch {
    return 'unreadable';
  }
  if (raw === undefined) return 'empty';
  try {
    readVault(secrets);
    return 'ok';
  } catch {
    return 'unreadable';
  }
}

/** Replaces the vault value with an empty vault. It does not read the old value, so it works on an unreadable vault. */
export function resetVault(secrets: Secrets): void {
  writeVault(secrets, emptyVault());
}

function writeVault(secrets: Secrets, vault: Vault): void {
  const text = JSON.stringify(vault);
  if (Buffer.byteLength(text, 'utf8') > VAULT_LIMIT_BYTES) throw new Error('Personal vault exceeds 4 MiB');
  secrets.set(VAULT_ID, text);
}

const text = (value: unknown, name: string, max = 256) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(`${name} is required`);
  return value;
};

function validate(collection: VaultCollection, record: Record<string, any>, store: Store, secrets: Secrets): Record<string, unknown> {
  switch (collection) {
    case 'webLogins': {
      let origin: URL;
      try {
        origin = new URL(record.origin);
      } catch {
        throw new Error('Website origin is not a URL');
      }
      if (origin.protocol !== 'https:') throw new Error('Website origin must be https');
      return {
        origin: origin.origin,
        username: text(record.username, 'Username'),
        password: text(record.password, 'Password', 4096),
        notes: String(record.notes ?? ''),
        totpSeed: record.totpSeed ? String(record.totpSeed) : undefined,
        authorTag: String(record.authorTag ?? ''),
        allowedAgents: Array.isArray(record.allowedAgents) ? record.allowedAgents.map(String) : [],
      };
    }
    case 'paymentCards': {
      const number = String(record.cardNumber ?? '');
      if (!/^\d{12,19}$/.test(number)) throw new Error('Card number must be 12 to 19 digits');
      const month = Number(record.expiryMonth);
      if (!Number.isInteger(month) || month < 1 || month > 12) throw new Error('Expiry month must be 1 to 12');
      if (record.billingContactId && !readVault(secrets).billingContacts.some((c) => c.id === record.billingContactId))
        throw new Error('Billing contact does not exist');
      return {
        label: text(record.label, 'Label'),
        cardholderName: text(record.cardholderName, 'Cardholder name'),
        cardNumber: number,
        expiryMonth: month,
        expiryYear: Number(record.expiryYear),
        securityCode: String(record.securityCode ?? ''),
        billingContactId: record.billingContactId ?? null,
        autoFillGrants: Array.isArray(record.autoFillGrants) ? record.autoFillGrants : [],
      };
    }
    case 'billingContacts':
      return {
        label: text(record.label, 'Label'),
        fullName: text(record.fullName, 'Full name'),
        address: String(record.address ?? ''),
        city: String(record.city ?? ''),
        region: String(record.region ?? ''),
        postalCode: String(record.postalCode ?? ''),
        country: String(record.country ?? ''),
        phone: String(record.phone ?? ''),
        email: String(record.email ?? ''),
      };
    case 'apiKeys':
      return {
        label: text(record.label, 'Label'),
        keyValue: text(record.keyValue, 'Key value', VAULT_LIMIT_BYTES),
        notes: String(record.notes ?? ''),
      };
  }
  void store;
}

/** Adds a validated record to a collection and returns its identifier. */
export function vaultAdd(store: Store, secrets: Secrets, collection: VaultCollection, record: Record<string, any>): string {
  const body = validate(collection, record, store, secrets);
  const vault = readVault(secrets);
  const id = randomUUID();
  vault[collection].push({ id, ...body });
  writeVault(secrets, vault);
  return id;
}

export function vaultList(secrets: Secrets, collection: VaultCollection): Array<{ id: string } & Record<string, unknown>> {
  return readVault(secrets)[collection];
}

export function vaultRemove(store: Store, secrets: Secrets, collection: VaultCollection, id: string): void {
  void store;
  const vault = readVault(secrets);
  vault[collection] = vault[collection].filter((r) => r.id !== id);
  writeVault(secrets, vault);
}
