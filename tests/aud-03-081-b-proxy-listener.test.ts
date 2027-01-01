import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { loadProxySettings, setProxyPort, proxyBearer } from '../server/mcp-proxy-settings';
import { startMcpProxy } from '../server/mcp-proxy-listener';

// Spec file 03 row 081 (AUD-03-081), slice B: the MCP OAuth proxy listens on the loopback port saved in the sealed settings, and
// only a caller holding the bearer for the route (HMAC of the route under the signing key) gets past the gate.
const UPSTREAM = 'https://auth.example.test/token';
let dir: string, store: Store, secrets: Secrets;
const stops: Array<() => Promise<void>> = [];
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-mcp-proxy-'));
  store = new Store(dir);
  secrets = new Secrets(store);
});
afterEach(async () => {
  while (stops.length) await stops.pop()!();
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

const freePort = () =>
  new Promise<number>((resolve) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as { port: number }).port;
      s.close(() => resolve(port));
    });
  });

it('the proxy listens on the saved loopback port', async () => {
  const port = await freePort();
  setProxyPort(secrets, port);
  const proxy = await startMcpProxy(secrets, UPSTREAM);
  stops.push(proxy.close);
  expect(proxy.port).toBe(port);
});

it('refuses a request with no bearer, and accepts the route bearer past the gate', async () => {
  const port = await freePort();
  setProxyPort(secrets, port);
  const proxy = await startMcpProxy(secrets, UPSTREAM);
  stops.push(proxy.close);
  const url = `http://127.0.0.1:${proxy.port}/`;
  expect((await fetch(url, { method: 'POST', body: '{}' })).status).toBe(401);
  const bearer = proxyBearer(loadProxySettings(secrets).signingKey, UPSTREAM);
  const passed = await fetch(url, { method: 'POST', body: '{}', headers: { authorization: `Bearer ${bearer}` } });
  expect(passed.status).not.toBe(401);
});

it('the signing key is sealed and not written to the data folder in plaintext', () => {
  const key = loadProxySettings(secrets).signingKey;
  expect(key).toMatch(/^[0-9a-f]{64}$/);
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isFile()) expect(readFileSync(path).includes(key)).toBe(false);
  }
});
