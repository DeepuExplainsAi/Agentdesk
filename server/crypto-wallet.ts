// Spec file 03 row 169 (AUD-03-086-A): the crypto token wallet. Owner key and backup record are sealed secrets and are
// registered for redaction on read (credentials). The ledger (delegated spend grant, spending policy rules, payment
// records) is one sealed envelope capped at 512 KiB, read without registration because it holds no credentials.
import type { Store } from './db';
import type { Secrets } from './secrets';

export const WALLET_ENVELOPE_BYTES = 512 * 1024;
export const PAYMENT_STATUSES = ['in-flight', 'settled', 'failed'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type SpendGrant = { tokenAllowance: number; expiresAt: number };
export type PolicyRule = { kind: string; value: string };
export type PaymentRecord = { id: string; amount: number; status: PaymentStatus; at: number };
type Ledger = { grant: SpendGrant | null; policy: PolicyRule[]; payments: PaymentRecord[] };

const keyId = (id: string) => `wallet-owner-key-${id}`;
const backupId = (id: string) => `wallet-backup-${id}`;
const ledgerId = (id: string) => `wallet-ledger-${id}`;

function readLedger(secrets: Secrets, id: string): Ledger {
  const raw = secrets.getUnregistered(ledgerId(id));
  return raw === undefined ? { grant: null, policy: [], payments: [] } : (JSON.parse(raw) as Ledger);
}

function writeLedger(secrets: Secrets, id: string, ledger: Ledger): void {
  const text = JSON.stringify(ledger);
  if (Buffer.byteLength(text, 'utf8') > WALLET_ENVELOPE_BYTES) throw new Error('Wallet ledger exceeds 512 KiB');
  secrets.set(ledgerId(id), text);
}

export function saveWallet(store: Store, secrets: Secrets, id: string, keys: { ownerPrivateKey: string; backupRecord: string }): void {
  if (!id || !keys.ownerPrivateKey || !keys.backupRecord) throw new Error('Wallet identifier, owner key and backup record are required');
  secrets.set(keyId(id), keys.ownerPrivateKey);
  secrets.set(backupId(id), keys.backupRecord);
  if (secrets.getUnregistered(ledgerId(id)) === undefined) writeLedger(secrets, id, { grant: null, policy: [], payments: [] });
  store.put('wallets', { id });
}

export function loadWallet(store: Store, secrets: Secrets, id: string) {
  if (!store.get('wallets', id)) return undefined;
  const ledger = readLedger(secrets, id);
  return {
    id,
    ownerPrivateKey: secrets.get(keyId(id)),
    backupRecord: secrets.get(backupId(id)),
    grant: ledger.grant,
    policy: ledger.policy,
    payments: ledger.payments,
  };
}

export function setSpendGrant(store: Store, secrets: Secrets, id: string, grant: SpendGrant): void {
  if (!store.get('wallets', id)) throw new Error('Wallet does not exist');
  if (!Number.isFinite(grant.tokenAllowance) || grant.tokenAllowance < 0) throw new Error('Token allowance must be zero or more');
  if (!Number.isFinite(grant.expiresAt) || grant.expiresAt <= 0) throw new Error('Grant expiration is required');
  writeLedger(secrets, id, { ...readLedger(secrets, id), grant });
}

export function setSpendPolicy(store: Store, secrets: Secrets, id: string, rules: PolicyRule[]): void {
  if (!store.get('wallets', id)) throw new Error('Wallet does not exist');
  for (const rule of rules) {
    if (!rule.kind || rule.kind.length > 64) throw new Error('Policy rule kind is required (up to 64 characters)');
    if (rule.value.length > 4096) throw new Error('Policy rule value is too long');
  }
  writeLedger(secrets, id, { ...readLedger(secrets, id), policy: rules });
}

/** Adds a payment, or replaces the record with the same identifier (so in-flight becomes settled in place). */
export function recordPayment(store: Store, secrets: Secrets, id: string, payment: PaymentRecord): void {
  if (!store.get('wallets', id)) throw new Error('Wallet does not exist');
  if (!(PAYMENT_STATUSES as readonly string[]).includes(payment.status)) throw new Error('Payment status must be in-flight, settled or failed');
  const ledger = readLedger(secrets, id);
  const at = ledger.payments.findIndex((p) => p.id === payment.id);
  if (at >= 0) ledger.payments[at] = payment;
  else ledger.payments.push(payment);
  writeLedger(secrets, id, ledger);
}
