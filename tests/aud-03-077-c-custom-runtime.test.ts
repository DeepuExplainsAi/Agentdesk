import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { saveCustomEndpoint } from '../server/custom-endpoints';
import { providerCredential, providerExtraHeaders } from '../server/custom-provider-runtime';

// Spec file 03 row 077 (AUD-03-077), slice C: the request path uses a custom endpoint's own sealed key and its declared headers.
// A custom header can never replace Authorization or Content-Type. Normal providers keep their own key.
let core: Core, dir: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-custom-rt-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  saveCustomEndpoint(
    core.store,
    secrets,
    {
      id: 'custom-rt',
      title: 'Gateway',
      baseUrl: 'https://gateway.example.test/v1',
      wireFormat: 'openai-chat',
      headers: [{ name: 'X-Team', value: 'core' }],
      declaredModels: [{ id: 'm1', contextWindow: 4096 }],
    },
    'custom-key-RT-0002',
  );
  secrets.set('provider-plain-1', 'plain-key-0003');
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('a custom endpoint reads its own sealed key; a normal provider reads its provider key', () => {
  expect(providerCredential(core.store, secrets, 'custom-rt')).toBe('custom-key-RT-0002');
  expect(providerCredential(core.store, secrets, 'plain-1')).toBe('plain-key-0003');
});

it('the declared headers are sent; a save that declares Authorization or Content-Type is refused', () => {
  expect(providerExtraHeaders(core.store, 'custom-rt')).toEqual({ 'X-Team': 'core' });
  expect(providerExtraHeaders(core.store, 'plain-1')).toEqual({});
  expect(() =>
    saveCustomEndpoint(
      core.store,
      secrets,
      {
        id: 'custom-bad',
        title: 'Bad',
        baseUrl: 'https://gateway.example.test/v1',
        wireFormat: 'openai-chat',
        headers: [{ name: 'Authorization', value: 'Bearer hijack' }],
        declaredModels: [{ id: 'm1', contextWindow: 4096 }],
      },
      'k',
    ),
  ).toThrow(/reserved/i);
});

it('the probe and the chat request in providers.ts resolve credentials and headers through this module', () => {
  const source = readFileSync(new URL('../server/providers.ts', import.meta.url), 'utf8');
  expect(source).toMatch(/const keyFor = \(p: Provider\) =>\s*\n\s*p\.id === 'openrouter-env' \? openRouterKey : providerCredential\(core\.store, secrets, p\.id\);/);
  expect(source).toContain('headers: auth(credential, providerExtraHeaders(core.store, provider.id)),');
  expect(source).toContain("import { providerCredential, providerExtraHeaders } from './custom-provider-runtime';");
});
