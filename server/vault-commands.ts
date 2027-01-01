// Spec file 03 row 084 (AUD-03-084-B): personal vault commands. Writes need an administrator. A list redacts every secret field:
// passwords, TOTP seeds, security codes and full card numbers never leave the vault through a list; a card shows its last four.
import type { Core } from './core';
import type { Secrets } from './secrets';
import { vaultAdd, vaultList, vaultRemove, vaultState, resetVault, type VaultCollection } from './personal-vault';
import { requireAdministrator } from './administrator';

const SECRET_FIELD = /^(password|totpseed|securitycode|secret|token|value|apikey)$/i;

function redact(record: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (key === 'cardNumber') {
      out.cardLast4 = String(value).slice(-4);
    } else if (!SECRET_FIELD.test(key)) {
      out[key] = value;
    }
  }
  return out;
}

export function registerVaultCommands(core: Core, secrets: Secrets) {
  core.handlers.set('vault.add', ({ collection, record }) => {
    requireAdministrator();
    return { id: vaultAdd(core.store, secrets, collection as VaultCollection, record) };
  });
  core.handlers.set('vault.list', ({ collection }) =>
    vaultList(secrets, collection as VaultCollection).map((r) => redact(r)),
  );
  // AUD-04-029-B: the Unreadable Vault state and the administrator-only reset that replaces it.
  core.handlers.set('vault.state', () => ({ state: vaultState(secrets) }));
  core.handlers.set('vault.reset', () => {
    requireAdministrator();
    resetVault(secrets);
    return { state: 'empty' };
  });
  core.handlers.set('vault.remove', ({ collection, id }) => {
    requireAdministrator();
    vaultRemove(core.store, secrets, collection as VaultCollection, id);
    return { id, removed: true };
  });
}
