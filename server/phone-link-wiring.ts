// Spec file 00 row 245 (AUD-00-245-I): wires the phone link state, its commands and the WebSocket bridge to the app's HTTP
// server. The socket accepts an upgrade only while the link is linked and the presented key matches the stored key.
import type { Server } from 'node:http';
import type { Core } from './core';
import type { Secrets } from './secrets';
import { registerPhoneLinkCommands } from './phone-link-commands';
import { attachPhoneLinkSocket } from './phone-link-socket';

export function attachPhoneLink(server: Server, core: Core, secrets: Secrets) {
  const link = registerPhoneLinkCommands(core, secrets);
  const socket = attachPhoneLinkSocket(server, {
    isLinked: () => link.state === 'linked',
    expectedKey: () => link.linkKey(),
  });
  return { close: () => socket.close() };
}
