import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { saveMcpTokens } from '../server/mcp-token-store';
import { registerMcpConnectionCommands } from '../server/mcp-connection-commands';
import { readFileSync } from 'node:fs';

// Spec file 03 row 163 (AUD-03-080), slice B: the connection list shows each remote MCP server's granted scopes, expiry and
// whether a refresh token is held. It never returns an access token, refresh token, client secret or registration data.
let core: Core, dir: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-mcp-conn-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  registerMcpConnectionCommands(core, secrets);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('lists each connection with its scopes, expiry and refresh flag, and no token or secret', async () => {
  saveMcpTokens(core.store, secrets, 'https://Mcp.Example.test/api/', {
    clientId: 'client-1',
    clientSecret: 'CLIENT-SECRET-VALUE-0012',
    grantedScopes: 'read write',
    registration: 'REGISTRATION-DATA-0013',
    accessToken: 'ACCESS-TOKEN-VALUE-0014',
    refreshToken: 'REFRESH-TOKEN-VALUE-0015',
    expiresAt: 1_900_000_000_000,
    authorizationServerUrl: 'https://auth.example.test',
  });
  const list = await core.execute('mcp.connections.list', {});
  expect(list).toEqual([
    {
      url: 'https://mcp.example.test/api',
      grantedScopes: 'read write',
      expiresAt: 1_900_000_000_000,
      authorizationServerUrl: 'https://auth.example.test',
      hasRefreshToken: true,
      unreadable: false,
    },
  ]);
  expect(JSON.stringify(list)).not.toMatch(/SECRET|ACCESS-TOKEN|REFRESH-TOKEN|REGISTRATION-DATA/);
});

it('the app entry registers the connection command', () => {
  expect(readFileSync(new URL('../server/index.ts', import.meta.url), 'utf8')).toContain('registerMcpConnectionCommands(core, secrets);');
});
