import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { loadCustomEndpoint } from '../server/custom-endpoints';
import { registerCustomProviders } from '../server/custom-provider-commands';
import { readFileSync as readSource } from 'node:fs';

// Spec file 03 row 077 (AUD-03-077), slice B: a custom provider is saved with its wire format, headers, declared models and a
// sealed authentication secret. Its provider row lists the declared models. Invalid records are refused.
let core: Core, dir: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-custom-prov-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  registerCustomProviders(core, secrets);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const input = (over: Record<string, unknown> = {}) => ({
  id: 'custom-a',
  name: 'Local gateway',
  baseUrl: 'https://gateway.example.test/v1/',
  wireFormat: 'openai-chat',
  headers: [{ name: 'X-Team', value: 'core' }],
  declaredModels: [
    { id: 'model-small', contextWindow: 8192 },
    { id: 'model-large', contextWindow: 128000, maxOutput: 4096 },
  ],
  apiKey: 'gateway-key-SECRET-0001',
  ...over,
});

it('saves the endpoint and a provider row whose models are the declared ids', async () => {
  const row = await core.execute('provider.custom.save', input());
  const endpoint = loadCustomEndpoint(core.store, 'custom-a');
  expect(endpoint?.baseUrl).toBe('https://gateway.example.test/v1');
  expect(endpoint?.headers).toEqual([{ name: 'X-Team', value: 'core' }]);
  expect(endpoint?.declaredModels.map((m) => m.id)).toEqual(['model-small', 'model-large']);
  expect(row.models).toEqual(['model-small', 'model-large']);
  expect(row.kind).toBe('openai');
  expect(row.hasKey).toBe(true);
  expect(core.store.get<any>('providers', 'custom-a')?.baseUrl).toBe('https://gateway.example.test/v1');
});

it('the authentication secret is sealed and never written to the data folder in plaintext', async () => {
  await core.execute('provider.custom.save', input());
  expect(secrets.get('provider-custom-custom-a')).toBe('gateway-key-SECRET-0001');
  expect(loadCustomEndpoint(core.store, 'custom-a')).not.toHaveProperty('apiKey');
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isFile()) expect(readFileSync(path).includes('gateway-key-SECRET-0001')).toBe(false);
  }
});

it('refuses a declared model without a positive context window, and an unknown wire format', async () => {
  await expect(
    core.execute('provider.custom.save', input({ declaredModels: [{ id: 'bad', contextWindow: 0 }] })),
  ).rejects.toThrow();
  await expect(core.execute('provider.custom.save', input({ wireFormat: 'anthropic' }))).rejects.toThrow();
  expect(loadCustomEndpoint(core.store, 'custom-a')).toBeUndefined();
});

it('the app entry registers the custom provider command after the provider commands', () => {
  const entry = readSource(new URL('../server/index.ts', import.meta.url), 'utf8');
  expect(entry.indexOf('registerCustomProviders(core, secrets)')).toBeGreaterThan(entry.indexOf('registerProviders(core'));
});
