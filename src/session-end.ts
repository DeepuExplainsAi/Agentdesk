import { authRequest } from './api';
import { endSessionAfter } from './browserFailedMessages';

// Every sign-out that ends this tab's session clears its stored failed sends, as logout does.

/** Revoking the session this tab runs in ends it. */
export async function revokeCurrentSession(id: string) {
  return endSessionAfter(() => authRequest('revoke-session', { id }));
}
/** Signing out everywhere ends this session too. */
export async function logoutEverywhere() {
  return endSessionAfter(() => authRequest('logout-everywhere'));
}
