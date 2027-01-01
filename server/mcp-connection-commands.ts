// Spec file 03 row 163 (AUD-03-080-B): the MCP connection list. Each row shows the normalized server address, granted scopes,
// expiry, the authorization server, and whether a refresh token is held. Tokens, client secrets and registration data are removed
// before the list leaves the server.
import type { Core } from './core';
import type { Secrets } from './secrets';
import { listMcpTokens } from './mcp-token-store';

export function registerMcpConnectionCommands(core: Core, secrets: Secrets) {
  core.handlers.set('mcp.connections.list', () =>
    listMcpTokens(core.store, secrets).map((entry) => {
      if ('unreadable' in entry) return { url: entry.url, unreadable: true, hasRefreshToken: false };
      return {
        url: entry.url,
        grantedScopes: entry.grantedScopes,
        expiresAt: entry.expiresAt,
        authorizationServerUrl: entry.authorizationServerUrl,
        hasRefreshToken: Boolean(entry.refreshToken),
        unreadable: false,
      };
    }),
  );
}
