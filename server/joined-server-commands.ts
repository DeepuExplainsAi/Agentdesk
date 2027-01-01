// Spec file 03 row 083 (AUD-03-083-B): joined remote server commands. Joining and removing need an administrator. Listing returns
// the public fields only; the session bearer stays in the secret store.
import type { Core } from './core';
import type { Secrets } from './secrets';
import { addJoinedServer, listJoinedServers, softDeleteJoinedServer } from './joined-servers';
import { requireAdministrator } from './administrator';

export function registerJoinedServerCommands(core: Core, secrets: Secrets) {
  core.handlers.set('joinedServer.join', (input) => {
    requireAdministrator();
    const { sessionBearer, ...publicInput } = input;
    return addJoinedServer(core.store, secrets, { ...publicInput, sessionBearer });
  });
  core.handlers.set('joinedServer.list', ({ includeRemoved }) => listJoinedServers(core.store, { includeRemoved }));
  core.handlers.set('joinedServer.remove', ({ serverId }) => {
    requireAdministrator();
    softDeleteJoinedServer(core.store, serverId);
    return { serverId, removed: true };
  });
}
