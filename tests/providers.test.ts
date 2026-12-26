import { childEnvironment } from '../server/child-environment';
import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { Runtime } from '../server/runtime';
import { createServer, type Server } from 'node:http';
let c: Core, s: Secrets, r: Runtime, dir: string;
beforeEach(() => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  dir = mkdtempSync(join(tmpdir(), 'agentdesk-provider-'));
  c = new Core(new Store(dir));
  s = new Secrets(c.store);
  r = new Runtime(c);
  registerProviders(c, s, r, {});
});
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  r.close();
  await new Promise((res) => setTimeout(res, 20));
  c.store.close();
  rmSync(dir, { recursive: true, force: true });
});
it('encrypts and authenticates secrets without including them in snapshots', () => {
  s.set('test', 'very-secret-value');
  expect(s.get('test')).toBe('very-secret-value');
  expect(JSON.stringify(c.store.all('secrets'))).not.toContain('very-secret-value');
  expect(JSON.stringify(c.snapshot())).not.toContain('very-secret-value');
  if (process.platform !== 'win32')
    expect(statSync(join(dir, 'secret-storage.key')).mode & 0o777).toBe(0o600);
  const row = c.store.get<any>('secrets', 'test');
  c.store.put('secrets', { ...row, id: 'other' });
  expect(() => s.get('other')).toThrow();
});
it('validates URLs and protects assigned provider models', async () => {
  await expect(
    c.execute('provider.save', {
      name: 'Bad',
      baseUrl: 'https://user:pass@example.com',
      models: ['a'],
    }),
  ).rejects.toThrow();
  const p = await c.execute('provider.save', {
    name: 'Local',
    baseUrl: 'http://127.0.0.1:1/v1',
    models: ['a'],
    apiKey: 'secret',
  });
  await c.execute('agent.create', { name: 'A', provider: p.id, model: 'a' });
  await expect(c.execute('provider.delete', { id: p.id })).rejects.toThrow('assigned');
  await expect(c.execute('provider.save', { ...p, models: ['b'] })).rejects.toThrow('assigned');
});
it('discovers models and streams a real compatible HTTP response', async () => {
  let authorized = false;
  const server = createServer((req, res) => {
    authorized = req.headers.authorization === 'Bearer test-key';
    if (req.url === '/v1/models') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ data: [{ id: 'fixture-model' }] }));
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    setTimeout(
      () =>
        res.end(
          'data: {"choices":[{"delta":{"content":"Hello from fixture"}}]}\n\ndata: [DONE]\n\n',
        ),
      240,
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = (server.address() as any).port;
    const p = await c.execute('provider.save', {
      name: 'Fixture',
      baseUrl: `http://127.0.0.1:${port}/v1`,
      models: ['fixture-model'],
      apiKey: 'test-key',
    });
    expect((await c.execute('provider.probe', { id: p.id })).models).toEqual(['fixture-model']);
    const a = await c.execute('agent.create', {
      name: 'A',
      provider: p.id,
      model: 'fixture-model',
    });
    const d = await c.execute('message.send', {
      agentId: a.id,
      clientMessageId: 'fixture-send',
      text: 'Hello',
    });
    // Streaming/network scheduling is not a 200 ms contract. Observe persisted
    // completion under the existing test timeout, and fail on any other terminal state.
    await new Promise<void>((resolve, reject) => {
      const check = () => {
        const status = c.getDelivery(d.id).status;
        if (!['complete', 'error', 'stopped'].includes(status)) return;
        c.events.off('change', check);
        if (status === 'complete') resolve();
        else reject(new Error('Fixture delivery ended as ' + status));
      };
      c.events.on('change', check);
      check();
    });
    expect(c.getDelivery(d.id).status).toBe('complete');
    expect(c.snapshot().messages.at(-1)?.text).toBe('Hello from fixture');
    expect(authorized).toBe(true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it('uses the environment-only OpenRouter key without storing or returning it', async () => {
  const fixtureKey = 'fixture-env-only-key';
  registerProviders(c, s, r, { openRouterKey: fixtureKey, openRouterModel: 'fixture/model' });
  const p = c.snapshot().providers.find((p) => p.id === 'openrouter-env')!;
  expect(p.environmentManaged).toBe(true);
  expect(p.enabled).toBe(true);
  expect(JSON.stringify(c.snapshot())).not.toContain(fixtureKey);
  expect(JSON.stringify(c.store.db.prepare('SELECT * FROM documents').all())).not.toContain(
    fixtureKey,
  );
  expect(c.store.all('secrets')).toEqual([]);
  await expect(
    c.execute('provider.save', { ...p, baseUrl: 'https://untrusted.example/v1', apiKey: 'x' }),
  ).rejects.toThrow('local .env');
  await expect(c.execute('provider.delete', { id: p.id })).rejects.toThrow('local .env');
  let authenticated = false;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    authenticated =
      (init.headers as Record<string, string>).Authorization === 'Bearer ' + fixtureKey;
    return new Response(
      'data: {"choices":[{"delta":{"content":"Real protocol fixture"}}]}\n\ndata: [DONE]\n\n',
      { headers: { 'Content-Type': 'text/event-stream' } },
    );
  });
  const a = await c.execute('agent.create', { name: 'Connected' });
  expect(a.provider).toBe(p.id);
  const d = await c.execute('message.send', {
    agentId: a.id,
    clientMessageId: 'env-send',
    text: 'Hello',
  });
  await expect.poll(() => c.getDelivery(d.id).status, { timeout: 5000 }).toBe('complete');
  expect(authenticated).toBe(true);
  expect(c.snapshot().messages.at(-1)?.text).toBe('Real protocol fixture');
  expect(c.snapshot().messages.at(-1)?.provider).toBe('openrouter-env');
});
it('shows an error instead of a fake reply when an assigned OpenRouter key is absent', async () => {
  registerProviders(c, s, r, { openRouterKey: 'fixture-key' });
  const stale = await c.execute('agent.create', { name: 'Previously connected' });
  registerProviders(c, s, r, {});
  const fresh = await c.execute('agent.create', { name: 'Offline' });
  expect(fresh.provider).toBe('demo');
  expect(c.snapshot().providers.find((p) => p.id === 'openrouter-env')?.hasKey).toBe(false);
  const d = await c.execute('message.send', {
    agentId: stale.id,
    clientMessageId: 'missing-key-send',
    text: 'hello',
  });
  await expect.poll(() => c.getDelivery(d.id).status, { timeout: 10000 }).toBe('error');
  expect(c.require<any>('agents', stale.id).provider).toBe('openrouter-env');
  expect(c.getDelivery(d.id).provider).toBe('openrouter-env');
  expect(c.snapshot().messages.at(-1)?.text).toContain('OpenRouter key is missing');
  expect(c.snapshot().messages.at(-1)?.status).toBe('error');
});

it('does not inherit the server credential into browser or offline subprocesses', () => {
  const source = {
    OPENROUTER_API_KEY: 'fixture-not-a-real-key',
    PATH: '/usr/bin',
    OTHER: 'preserved',
  };
  expect(childEnvironment(source)).toEqual({ PATH: '/usr/bin' });
  expect(source.OPENROUTER_API_KEY).toBe('fixture-not-a-real-key');
});

it('shows a clear chat error on rejected OpenRouter credentials without leaking or falling back', async () => {
  registerProviders(c, s, r, { openRouterKey: 'fixture-invalid-key' });
  vi.stubGlobal('fetch', async () => new Response('do not echo upstream secrets', { status: 401 }));
  const a = await c.execute('agent.create', { name: 'Rejected credentials' });
  const d = await c.execute('message.send', {
    agentId: a.id,
    clientMessageId: 'bad-key',
    text: 'hello',
  });
  await expect.poll(() => c.getDelivery(d.id).status).toBe('error');
  const m = c.snapshot().messages.at(-1)!;
  expect(m.provider).toBe('openrouter-env');
  expect(m.status).toBe('error');
  expect(m.text).toContain('HTTP 401');
  expect(m.text).not.toContain('fixture-invalid-key');
  expect(m.text).not.toContain('do not echo');
  expect(m.text).not.toContain('offline demo');
});

it('protects the selected new-agent default when disabling, removing models or deleting', async () => {
  const { registerSettings } = await import('../server/settings');
  registerSettings(c);
  const p = await c.execute('provider.save', {
    name: 'Default local',
    baseUrl: 'http://127.0.0.1:1/v1',
    models: ['a', 'b'],
  });
  await c.execute('settings.update', { defaultProvider: p.id, defaultModel: 'a' });
  await expect(c.execute('provider.save', { ...p, enabled: false })).rejects.toThrow('default');
  await expect(c.execute('provider.save', { ...p, models: ['b'] })).rejects.toThrow('default');
  await expect(c.execute('provider.delete', { id: p.id })).rejects.toThrow('default');
  await c.execute('settings.update', { defaultProvider: '', defaultModel: '' });
  await c.execute('provider.save', { ...p, enabled: false });
  await c.execute('provider.delete', { id: p.id });
  expect(c.snapshot().providers.some((row) => row.id === p.id)).toBe(false);
});

it('applies the same default and assigned-model protection to command providers before changing encrypted environment', async () => {
  const { registerSettings } = await import('../server/settings');
  const { registerRunner } = await import('../server/runner');
  registerSettings(c);
  registerRunner(c, s, r);
  const input = {
    name: 'Command default',
    command: process.execPath,
    args: ['--version'],
    models: ['a', 'b'],
    env: { TEST_SCOPE: 'original' },
  };
  const p = await c.execute('runner.save', input);
  await c.execute('settings.update', { defaultProvider: p.id, defaultModel: 'a' });
  await expect(
    c.execute('runner.save', {
      ...input,
      id: p.id,
      enabled: false,
      env: { TEST_SCOPE: 'changed' },
    }),
  ).rejects.toThrow('default');
  await expect(c.execute('runner.save', { ...input, id: p.id, models: ['b'] })).rejects.toThrow(
    'default',
  );
  expect(JSON.parse(s.get('runner-' + p.id)!)).toEqual({ TEST_SCOPE: 'original' });
  await c.execute('settings.update', { defaultProvider: '', defaultModel: '' });
  await c.execute('agent.create', { name: 'Command teammate', provider: p.id, model: 'a' });
  await expect(c.execute('runner.save', { ...input, id: p.id, models: ['b'] })).rejects.toThrow(
    'assigned',
  );
});

it('protects deferred HTTP and command assignments, including model-only switches and deletion', async () => {
  const { registerRunner } = await import('../server/runner');
  registerRunner(c, s, r);
  const http = await c.execute('provider.save', {
    name: 'Deferred HTTP',
    baseUrl: 'http://127.0.0.1:1/v1',
    models: ['a', 'b'],
  });
  const runnerInput = {
    name: 'Deferred command',
    command: process.execPath,
    args: ['--version'],
    models: ['a', 'b'],
    env: { TEST_SCOPE: 'retained' },
  };
  const runner = await c.execute('runner.save', runnerInput);
  const agent = await c.execute('agent.create', { name: 'Working teammate' });
  // Hold the current pair without starting a provider process/network turn.
  c.store.put('agents', { ...agent, status: 'working' });
  for (const provider of [http, runner]) {
    await c.execute('agent.update', { id: agent.id, provider: provider.id, model: 'b' });
    const save = (extra: Record<string, unknown>) =>
      provider.id === http.id
        ? c.execute('provider.save', { ...http, ...extra })
        : c.execute('runner.save', { ...runnerInput, id: runner.id, ...extra });
    await expect(save({ enabled: false })).rejects.toThrow('assigned');
    await expect(save({ models: ['a'] })).rejects.toThrow('assigned');
    await expect(c.execute('provider.delete', { id: provider.id })).rejects.toThrow('assigned');
    await save({ models: ['a', 'b'] });
  }
  expect(JSON.parse(s.get('runner-' + runner.id)!)).toEqual({ TEST_SCOPE: 'retained' });
  c.store.put('agents', { ...agent, provider: http.id, model: 'a', status: 'working' });
  await c.execute('agent.update', { id: agent.id, model: 'b' });
  await expect(c.execute('provider.save', { ...http, models: ['a'] })).rejects.toThrow('assigned');
});
