import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders, openAIStream } from '../server/providers';

const gate = vi.hoisted(() => ({ enter: () => {}, resume: Promise.resolve() }));
vi.mock('../server/compaction', async (original) => {
  const actual = await original<typeof import('../server/compaction')>();
  return {
    ...actual,
    compactTurn: async (_core: unknown, _delivery: unknown, history: unknown) => {
      gate.enter();
      await gate.resume;
      return history;
    },
  };
});

it('snapshots the credential with the endpoint before compaction yields', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-provider-race-'));
  const core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    secrets = new Secrets(core.store);
  let seen: string | undefined;
  const server = createServer((req, res) => {
    seen = req.headers.authorization;
    res.setHeader('Content-Type', 'text/event-stream');
    res.end('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  let release!: () => void, entered!: () => void;
  const ready = new Promise<void>((resolve) => {
    entered = resolve;
  });
  gate.enter = entered;
  gate.resume = new Promise<void>((resolve) => {
    release = resolve;
  });
  try {
    registerProviders(core, secrets, runtime, {});
    const p = await core.execute('provider.save', {
      name: 'Fixture',
      baseUrl: `http://127.0.0.1:${(server.address() as any).port}/v1`,
      models: ['fixture'],
    });
    const a = await core.execute('agent.create', {
      name: 'Fixture',
      provider: p.id,
      model: 'fixture',
    });
    const call = openAIStream(
      core,
      secrets,
      a,
      { id: 'race-delivery', conversationId: a.id, text: 'fixture', createdAt: Date.now() } as any,
      () => {},
      new AbortController().signal,
    );
    await ready;
    await core.execute('provider.save', {
      ...p,
      baseUrl: 'http://127.0.0.1:1/v1',
      apiKey: 'new-secret',
    });
    release();
    await call;
    expect(seen).toBeUndefined();
  } finally {
    release();
    runtime.close();
    core.store.close();
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});

it('does not let a delayed validated replacement undo a later pool clear', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-pool-race-'));
  const core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    secrets = new Secrets(core.store);
  let entered!: () => void, release!: () => void;
  const ready = new Promise<void>((r) => {
    entered = r;
  });
  const hold = new Promise<void>((r) => {
    release = r;
  });
  const server = createServer(async (_req, res) => {
    entered();
    await hold;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ data: [{ id: 'fixture' }] }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    registerProviders(core, secrets, runtime, {});
    const p = await core.execute('provider.save', {
      name: 'Fixture',
      baseUrl: `http://127.0.0.1:${(server.address() as any).port}/v1`,
      models: ['fixture'],
    });
    const pending = core.execute('provider.accounts', { id: p.id, keys: ['pending-key'] });
    await ready;
    await core.execute('provider.accounts', { id: p.id, keys: [] });
    release();
    await expect(pending).rejects.toThrow('superseded');
    expect(JSON.parse(secrets.get('pool-' + p.id)!)).toEqual([]);
  } finally {
    release();
    runtime.close();
    core.store.close();
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});
