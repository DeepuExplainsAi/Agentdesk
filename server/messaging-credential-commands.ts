// Spec file 03 row 079 (AUD-03-079-B): messaging credential commands. Saving needs an administrator. The read returns the
// display name and the field names only, so no credential value leaves the secret store through this command.
import type { Core } from './core';
import type { Secrets } from './secrets';
import { loadMessagingCredentials, saveMessagingCredentials } from './messaging-credentials';
import { requireAdministrator } from './administrator';

export function registerMessagingCredentialCommands(core: Core, secrets: Secrets) {
  core.handlers.set('messaging.credentials.save', (input) => {
    requireAdministrator();
    saveMessagingCredentials(core.store, secrets, input);
    return { connectionId: input.connectionId, displayName: input.displayName, fields: Object.keys(input.credentials) };
  });
  core.handlers.set('messaging.credentials.get', ({ connectionId }) => {
    const saved = loadMessagingCredentials(core.store, secrets, connectionId);
    if (!saved) return null;
    return {
      connectionId: saved.connectionId,
      displayName: saved.displayName,
      fields: Object.keys(saved.credentials),
    };
  });
}
