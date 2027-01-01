import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { validateCustomEndpoint, saveCustomEndpoint, loadCustomEndpoint } from '../server/custom-endpoints';

// Spec file 03 row 160 (AUD-03-077), slice A: a custom endpoint record. Plaintext metadata in the store; the
// authentication secret sealed under a provider- key. Wire format: the runtime sends OpenAI-style chat completions
// only (server/providers.ts), so that is the one accepted value.
const base = {
  id: 'my-gateway',
  baseUrl: 'https://gateway.example.test/v1/',
  title: 'My gateway',
  wireFormat: 'openai-chat',
  headers: [{ name: 'X-Team', value: 'ops' }],
  declaredModels: [{ id: 'model-a', contextWindow: 128000, maxOutput: 4096 }],
};

it('accepts a valid endpoint and strips trailing slashes from the base address', () => {
  const ok = validateCustomEndpoint(base);
  expect(ok.baseUrl).toBe('https://gateway.example.test/v1');
});

it('refuses a non-http base address and any wire format other than openai-chat', () => {
  expect(() => validateCustomEndpoint({ ...base, baseUrl: 'ftp://x.test' })).toThrow(/base address/);
  expect(() => validateCustomEndpoint({ ...base, wireFormat: 'anthropic' })).toThrow(/wire format/);
});

it('refuses authorization headers, duplicate header names and more than 16 headers', () => {
  expect(() => validateCustomEndpoint({ ...base, headers: [{ name: 'Authorization', value: 'x' }] })).toThrow(/header/);
  expect(() =>
    validateCustomEndpoint({
      ...base,
      headers: [
        { name: 'X-A', value: '1' },
        { name: 'x-a', value: '2' },
      ],
    }),
  ).toThrow(/duplicate/);
  const many = Array.from({ length: 17 }, (_, i) => ({ name: `X-${i}`, value: 'v' }));
  expect(() => validateCustomEndpoint({ ...base, headers: many })).toThrow(/16/);
});

it('requires declared models with a positive integer context window and an optional positive max output', () => {
  expect(() => validateCustomEndpoint({ ...base, declaredModels: [] })).toThrow(/model/);
  expect(() =>
    validateCustomEndpoint({ ...base, declaredModels: [{ id: 'm', contextWindow: 0 }] }),
  ).toThrow(/context window/);
  expect(() =>
    validateCustomEndpoint({ ...base, declaredModels: [{ id: 'm', contextWindow: 8000, maxOutput: 1.5 }] }),
  ).toThrow(/max output/);
  const ok = validateCustomEndpoint({ ...base, declaredModels: [{ id: 'm', contextWindow: 8000 }] });
  expect(ok.declaredModels[0].maxOutput).toBeUndefined();
});

it('saves metadata in plaintext and seals the auth secret; load returns the record without the secret', () => {
  const store = new Store(mkdtempSync(join(tmpdir(), 'ad-077a-')));
  const secrets = new Secrets(store);
  saveCustomEndpoint(store, secrets, base, 'sk-gateway-SECRET-77');
  const row = JSON.stringify(store.get('customEndpoints', 'my-gateway'));
  expect(row).toContain('gateway.example.test');
  expect(row).not.toContain('sk-gateway-SECRET-77');
  expect(secrets.get('provider-custom-my-gateway')).toBe('sk-gateway-SECRET-77');
  const loaded = loadCustomEndpoint(store, 'my-gateway');
  expect(loaded?.title).toBe('My gateway');
  expect(loaded).not.toHaveProperty('auth');
});
