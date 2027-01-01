// AUD-00-140-B: the reachable server clauses of the MCP sign-in and custom OAuth app registration.
// Client secret (vault-held, sent on the token exchange, never in the authorize URL), scopes (validated, sent on
// the authorize request) and the redirect URI rule (absolute, no fragment, HTTPS or loopback HTTP).
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerMcp } from '../server/mcp-client';
import { registerMcpOAuth } from '../server/mcp-oauth';

let core: Core, secrets: Secrets, dir: string, tokenServer: Server, tokenBodies: URLSearchParams[], base: string, serverId: string;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-oauth-app-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  registerMcp(core, secrets);
  registerMcpOAuth(core, secrets);
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  tokenBodies = [];
  tokenServer = createServer((req, res) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      tokenBodies.push(new URLSearchParams(data));
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ access_token: 'fixture-token', expires_in: 3600 }));
    });
  });
  await new Promise<void>((r) => tokenServer.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(tokenServer.address() as any).port}`;
  const m = await core.execute('mcp.save', {
    name: 'Fixture',
    executable: process.execPath,
    args: [join(process.cwd(), 'tests/fixtures/mcp-server.mjs')],
    enabled: true,
  });
  serverId = m.id;
});

afterEach(() => {
  tokenServer.close();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

const start = (extra: Record<string, unknown> = {}) =>
  core.execute('mcp.oauthstart', {
    serverId,
    name: 'Custom app',
    authorizeUrl: base + '/authorize',
    tokenUrl: base + '/token',
    clientId: 'client-abc',
    redirectUri: 'http://localhost/callback',
    ...extra,
  } as any);

it('sends the registered scopes on the authorize request', async () => {
  const flow = await start({ scopes: ['mail.read', 'calendar.read'] });
  const url = new URL(flow.authorizeUrl);
  expect(url.searchParams.get('scope')).toBe('mail.read calendar.read');
});

it('omits the scope parameter when no scopes are registered', async () => {
  const flow = await start();
  expect(new URL(flow.authorizeUrl).searchParams.has('scope')).toBe(false);
});

it('accepts printable scope tokens without spaces', async () => {
  await expect(start({ scopes: ['mail.read', 'cal:write', 'a/b_c-d'] })).resolves.toBeTruthy();
});

it('rejects a scope that contains whitespace or control characters', async () => {
  await expect(start({ scopes: ['mail read'] })).rejects.toThrow();
  await expect(start({ scopes: ['mail\nread'] })).rejects.toThrow();
  await expect(start({ scopes: ['mail"read'] })).rejects.toThrow();
});

it('keeps the client secret out of the authorize URL and the plain store', async () => {
  const flow = await start({ clientSecret: 'fixture-client-secret-value' });
  expect(flow.authorizeUrl).not.toContain('fixture-client-secret-value');
  expect(JSON.stringify(core.store.all('secrets'))).not.toContain('fixture-client-secret-value');
});

it('sends the client secret on the token exchange and clears it after use', async () => {
  const flow = await start({ clientSecret: 'fixture-client-secret-value' });
  await core.execute('mcp.oauthfinish', { state: flow.state, code: 'code-1' });
  expect(tokenBodies).toHaveLength(1);
  expect(tokenBodies[0].get('client_secret')).toBe('fixture-client-secret-value');
  expect(core.store.all<any>('secrets').some((row) => JSON.stringify(row).includes('client-secret'))).toBe(false);
});

it('a public client sends no client secret', async () => {
  const flow = await start();
  await core.execute('mcp.oauthfinish', { state: flow.state, code: 'code-2' });
  expect(tokenBodies[0].has('client_secret')).toBe(false);
});

it('rejects a redirect URI with a fragment or credentials', async () => {
  await expect(start({ redirectUri: 'https://example.test/cb#frag' })).rejects.toThrow();
  await expect(start({ redirectUri: 'https://user:pw@example.test/cb' })).rejects.toThrow();
});

it('rejects a non-loopback plain HTTP redirect URI and accepts HTTPS or loopback', async () => {
  await expect(start({ redirectUri: 'http://example.test/cb' })).rejects.toThrow();
  await expect(start({ redirectUri: 'https://example.test/cb' })).resolves.toBeTruthy();
  await expect(start({ redirectUri: 'http://127.0.0.1:8123/cb' })).resolves.toBeTruthy();
});
