// The administrator gate shared by the commands that change host-wide links and definitions. An owner or administrator passes;
// a call with no signed-in actor (the desktop's own local call) passes, as in the analytics opt-in command.
import { currentActor } from './request-context';
import { PublicError } from './public-error';

export function requireAdministrator() {
  const actor = currentActor();
  if (actor && !['owner', 'admin'].includes(actor.role)) throw new PublicError('Administrator role required');
}
