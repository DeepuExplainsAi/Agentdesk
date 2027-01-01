import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Runtime } from '../server/runtime';
import { registerProviders } from '../server/providers';

const observed = vi.hoisted(() => ({ calls: 0 }));
vi.mock('node:dns/promises', () => ({ lookup: async () => [{ address: '8.8.8.8', family: 4 }] }));
vi.mock('undici', async (original) => {
  const actual = await original<typeof import('undici')>();
  return {
    ...actual,
    fetch: async (
      _url: string,
      init: { headers?: Record<string, string>; dispatcher?: unknown },
    ) => {
      expect(init.dispatcher).toBeTruthy();
      expect(init.headers?.Authorization).toBe('Bearer fixture-key');
      observed.calls++;
      return new actual.Response(JSON.stringify({ data: [{ id: 'fixture-model' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  };
});

it('validates and saves named and pooled accounts through the public transport without local opt-in', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '0');
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-public-models-'));
  const core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    secrets = new Secrets(core.store);
  try {
    registerProviders(core, secrets, runtime, {});
    const provider = await core.execute('provider.save', {
      name: 'Public fixture',
      baseUrl: 'https://public.example/v1',
      models: ['fixture-model'],
    });
    const account = await core.execute('provider.accountAdd', {
      id: provider.id,
      apiKey: 'fixture-key',
    });
    expect(account.accounts[0].models).toEqual(['fixture-model']);
    await core.execute('provider.accounts', { id: provider.id, keys: ['fixture-key'] });
    expect(core.store.get<any>('providerPools', provider.id).count).toBe(1);
    expect(observed.calls).toBe(2);
  } finally {
    runtime.close();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});
