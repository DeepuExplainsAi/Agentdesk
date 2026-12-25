// Spec file 00 row 245 (AUD-00-245-H): the phone pairing commands. Status is open to any signed-in user; pairing and revoke
// need an owner or administrator, the same rule as analytics opt-in.
import type { Core } from './core';
import type { Secrets } from './secrets';
import { currentActor } from './request-context';
import { PublicError } from './public-error';
import { phoneLinkService } from './phone-link-store';

function requireAdministrator() {
  const actor = currentActor();
  if (actor && !['owner', 'admin'].includes(actor.role)) throw new PublicError('Administrator role required');
}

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
  return link;
}
