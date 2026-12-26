// Spec file 00 row 245 (AUD-00-245-H): the phone pairing commands. Status is open to any signed-in user; pairing and revoke
// need an owner or administrator, the same rule as analytics opt-in.
import type { Core } from './core';
import type { Secrets } from './secrets';
import { requireAdministrator } from './administrator';
import { phoneLinkService } from './phone-link-store';
import { loadPhonePolicy, savePhonePolicy } from './phone-allowlist';

/** Registers the commands and returns the one link service they use, so the socket and the commands share state. */
export function registerPhoneLinkCommands(core: Core, secrets: Secrets) {
  const link = phoneLinkService(core.store, secrets);
  core.handlers.set('phone.status', () => ({ state: link.state, linked: link.state === 'linked' }));
  core.handlers.set('phone.pair.start', () => {
    requireAdministrator();
    return link.startPairing(Date.now());
  });
  core.handlers.set('phone.pair.confirm', ({ code, linkKey }) => {
    requireAdministrator();
    link.confirm(code, linkKey, Date.now());
    return { state: link.state, linked: link.state === 'linked' };
  });
  core.handlers.set('phone.revoke', () => {
    requireAdministrator();
    link.revoke();
    return { state: link.state, linked: false };
  });
  core.handlers.set('phone.allowlist.get', () => loadPhonePolicy(core.store));
  core.handlers.set('phone.allowlist.set', (input) => {
    requireAdministrator();
    savePhonePolicy(core.store, {
      contacts: Object.fromEntries(input.contacts.map((c: { id: string; readOnly: boolean }) => [c.id, { readOnly: c.readOnly }])),
      groups: Object.fromEntries(
        input.groups.map((g: { id: string; everyMessage: boolean; readOnly: boolean }) => [
          g.id,
          { everyMessage: g.everyMessage, readOnly: g.readOnly },
        ]),
      ),
    });
    return loadPhonePolicy(core.store);
  });
  return link;
}
