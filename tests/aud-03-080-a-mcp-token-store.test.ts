import { it, expect, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { clearSecretValues } from '../server/secret-redaction';
import {
  normalizeMcpUrl,
  saveMcpTokens,
  loadMcpTokens,
  listMcpTokens,
  MCP_TOKEN_ENVELOPE_BYTES,
  mcpSecretId,
} from '../server/mcp-token-store';

// Spec file 03 row 163 (AUD-03-080), slice A: the MCP OAuth token record, keyed by the normalized remote MCP URL. Each
// sensitive value is its own sealed secret; the client identifier, scopes, expiry and authorization server are plaintext
// metadata. An unreadable entry is reported on its own and does not block the readable ones.
beforeEach(() => clearSecretValues());

const fresh = () => {
  const store = new Store(mkdtempSync(join(tmpdir(), 'ad-080a-')));
  return { store, secrets: new Secrets(store) };
};

const record = {
  clientId: 'client-80',
  clientSecret: 'cs-SECRET-80',
  grantedScopes: 'read write',
  registration: '{"client_id":"client-80","registered":true}',
  accessToken: 'at-SECRET-80',
  refreshToken: 'rt-SECRET-80',
  expiresAt: 1_900_000_000_000,
  authorizationServerUrl: 'https://auth.example.test',
};

it('normalizes the remote URL: lower-case scheme and host, default port and fragment removed, trailing slash removed', () => {
  expect(normalizeMcpUrl('HTTPS://Example.com:443/mcp/#frag')).toBe('https://example.com/mcp');
  expect(normalizeMcpUrl('https://example.com/mcp?x=1')).toBe('https://example.com/mcp?x=1');
  expect(normalizeMcpUrl('http://example.com:80/')).toBe('http://example.com/');
});

it('the record is keyed by the normalized URL and the tokens are sealed', () => {
  const { store, secrets } = fresh();
  saveMcpTokens(store, secrets, 'HTTPS://Example.com:443/mcp/', record);
  const loaded = loadMcpTokens(store, secrets, 'https://example.com/mcp');
  expect(loaded?.accessToken).toBe('at-SECRET-80');
  expect(loaded?.clientSecret).toBe('cs-SECRET-80');
  expect(loaded?.grantedScopes).toBe('read write');
  expect(loadMcpTokens(store, secrets, 'https://other.example.test/mcp')).toBeUndefined();
  const metadata = JSON.stringify(store.all('mcpTokenRecords'));
  expect(metadata).toContain('client-80');
  expect(metadata).not.toContain('at-SECRET-80');
  expect(metadata).not.toContain('cs-SECRET-80');
});

it('refuses granted scopes over 1,024 characters and a record over 256 KiB', () => {
  const { store, secrets } = fresh();
  expect(() => saveMcpTokens(store, secrets, 'https://a.example.test/mcp', { ...record, grantedScopes: 's'.repeat(1025) })).toThrow(/scopes/);
  expect(() =>
    saveMcpTokens(store, secrets, 'https://a.example.test/mcp', {
      ...record,
      accessToken: 'a'.repeat(MCP_TOKEN_ENVELOPE_BYTES),
    }),
  ).toThrow(/256 KiB/);
});

it('an unreadable entry is reported alone and the readable entries still load', () => {
  const { store, secrets } = fresh();
  saveMcpTokens(store, secrets, 'https://good.example.test/mcp', record);
  saveMcpTokens(store, secrets, 'https://bad.example.test/mcp', { ...record, accessToken: 'at-bad-80' });
  const row = store.get<any>('secrets', mcpSecretId('https://bad.example.test/mcp', 'access'));
  expect(row).toBeDefined();
  store.put('secrets', { ...row, data: Buffer.from('tampered-bytes-not-valid').toString('base64') });
  const all = listMcpTokens(store, secrets);
  const good = all.find((entry) => entry.url === 'https://good.example.test/mcp');
  const bad = all.find((entry) => entry.url === 'https://bad.example.test/mcp');
  expect(good && 'accessToken' in good && good.accessToken).toBe('at-SECRET-80');
  expect(bad && 'unreadable' in bad && bad.unreadable).toBe(true);
});
