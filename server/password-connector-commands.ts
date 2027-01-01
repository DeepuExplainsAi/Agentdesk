// Spec file 03 row 085 (AUD-03-085-B): connector slot commands. Saving needs an administrator. The read returns the settings and
// whether a token is held; the token itself never leaves the secret store through this command.
import type { Core } from './core';
import type { Secrets } from './secrets';
import { connectorToken, loadConnector, saveConnector, type ConnectorSlot } from './password-connectors';
import { requireAdministrator } from './administrator';

export function registerConnectorCommands(core: Core, secrets: Secrets) {
  core.handlers.set('passwordConnector.save', ({ slot, settings, token }) => {
    requireAdministrator();
    saveConnector(core.store, secrets, slot as ConnectorSlot, settings, token);
    return { slot, saved: true };
  });
  core.handlers.set('passwordConnector.get', ({ slot }) => {
    const row = loadConnector(core.store, slot as ConnectorSlot);
    if (!row) return null;
    const { id: _id, version: _version, ...settings } = row;
    return { ...settings, hasToken: connectorToken(secrets, slot as ConnectorSlot) !== undefined };
  });
}
