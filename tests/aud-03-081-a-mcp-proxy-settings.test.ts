import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import {
  loadProxySettings,
  setProxyPort,
  proxyBearer,
  PROXY_SETTINGS_VERSION,
} from '../server/mcp-proxy-settings';

// Spec file 03 row 164 (AUD-03-081), slice A: the MCP OAuth proxy settings. A versioned JSON record sealed in the secrets
// store: the loopback port (1 to 65535 or null) and a high-entropy signing key. The bearer for a proxy route is
// derived from the key, so it is deterministic per route.
const fresh = () => {
  const store = new Store(mkdtempSync(join(tmpdir(), 'ad-081a-')));
  return { store, secrets: new Secrets(store) };
};

it('the first load creates version 1 settings with no port and a 256-bit signing key; later loads keep the key', () => {
  const { secrets } = fresh();
  const first = loadProxySettings(secrets);
  expect(first.version).toBe(PROXY_SETTINGS_VERSION);
  expect(first.port).toBeNull();
  expect(first.signingKey).toMatch(/^[a-f0-9]{64}$/);
  expect(loadProxySettings(secrets).signingKey).toBe(first.signingKey);
});

it('the port must be 1 to 65535 or null', () => {
  const { secrets } = fresh();
  setProxyPort(secrets, 28500);
  expect(loadProxySettings(secrets).port).toBe(28500);
  setProxyPort(secrets, 1);
  setProxyPort(secrets, 65535);
  setProxyPort(secrets, null);
  expect(loadProxySettings(secrets).port).toBeNull();
  expect(() => setProxyPort(secrets, 0)).toThrow(/port/);
  expect(() => setProxyPort(secrets, 65536)).toThrow(/port/);
  expect(() => setProxyPort(secrets, 1.5)).toThrow(/port/);
});

it('the bearer for a route is deterministic, differs per route and per key', () => {
  const { secrets } = fresh();
  const settings = loadProxySettings(secrets);
  const a1 = proxyBearer(settings.signingKey, 'mcp-server-a');
  expect(a1).toBe(proxyBearer(settings.signingKey, 'mcp-server-a'));
  expect(a1).toMatch(/^[a-f0-9]{64}$/);
  expect(proxyBearer(settings.signingKey, 'mcp-server-b')).not.toBe(a1);
  expect(proxyBearer('0'.repeat(64), 'mcp-server-a')).not.toBe(a1);
});

it('the settings are sealed: the signing key is not in any plaintext store row', () => {
  const { store, secrets } = fresh();
  const settings = loadProxySettings(secrets);
  expect(JSON.stringify(store.all('secrets'))).not.toContain(settings.signingKey);
});

it('a settings record with an unknown version is refused', () => {
  const { secrets } = fresh();
  loadProxySettings(secrets);
  secrets.set('mcp-proxy-settings', JSON.stringify({ version: 9, port: null, signingKey: 'a'.repeat(64) }));
  expect(() => loadProxySettings(secrets)).toThrow(/version/);
});
