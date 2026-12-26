// Spec file 03 row 088 (AUD-03-088-B): mail account commands. Adding needs an administrator. The list returns the email, display
// name and server settings; the password stays in the secret store.
import type { Core } from './core';
import type { Secrets } from './secrets';
import { addMailAccount, listMailAccounts } from './mail-accounts';
import { requireAdministrator } from './administrator';

export function registerMailAccountCommands(core: Core, secrets: Secrets) {
  core.handlers.set('mail.account.add', (input) => {
    requireAdministrator();
    addMailAccount(core.store, secrets, input, input.password);
    return { email: input.email.trim().toLowerCase(), displayName: input.displayName };
  });
  core.handlers.set('mail.account.list', () => listMailAccounts(core.store));
}
