import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { selectedAccount, contextPolicy } from '../server/provider-preferences';

it('validates named keys before saving, sequences names, assigns only exposed models and retains context size', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-key-accounts-'));
  const core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    secrets = new Secrets(core.store);
  const server = createServer((req, res) => {
    const key = req.headers.authorization;
    if (key === 'Bearer refused') {
      res.writeHead(401);
      res.end();
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ data: [{ id: key === 'Bearer first-key' ? 'one' : 'two' }] }));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    registerProviders(core, secrets, runtime, {});
    await core.execute('provider.modelUse', { id: 'demo', model: 'demo-v1', enabled: false });
    expect((await core.execute('agent.create', { name: 'Available automatic model' })).model).toBe(
      'demo-concise',
    );
    const p = await core.execute('provider.save', {
      name: 'Accounts',
      baseUrl: `http://127.0.0.1:${(server.address() as any).port}/v1`,
      models: ['normal'],
    });
    await expect(
      core.execute('provider.accountAdd', { id: p.id, apiKey: 'refused' }),
    ).rejects.toThrow('Nothing saved');
    expect(core.store.all('providerAccounts')).toEqual([]);
    const first = await core.execute('provider.accountAdd', { id: p.id, apiKey: 'first-key' });
    const second = await core.execute('provider.accountAdd', { id: p.id, apiKey: 'second-key' });
    expect(first.accounts[0].name).toBe('API key account 1');
    expect(second.accounts[0].name).toBe('API key account 2');
    // Replacing or clearing the legacy pool must not consume named-account slots.
    await core.execute('provider.accounts', { id: p.id, keys: Array(10).fill('first-key') });
    await core.execute('provider.accounts', { id: p.id, keys: ['second-key'] });
    expect(JSON.parse(secrets.get('pool-' + p.id)!)).toEqual(['second-key']);
    await core.execute('provider.accounts', { id: p.id, keys: [] });
    expect(JSON.parse(secrets.get('pool-' + p.id)!)).toEqual([]);
    const preferences = await core.execute('provider.preferences', { id: p.id });
    expect(preferences.accounts.map((a: any) => a.models)).toEqual([['one'], ['two']]);
    for (const text of [
      JSON.stringify(preferences),
      JSON.stringify(core.snapshot()),
      JSON.stringify(core.store.all('secrets')),
    ]) {
      expect(text).not.toContain('first-key');
      expect(text).not.toContain('second-key');
      expect(text).not.toContain('refused');
    }
    await core.execute('provider.modelUse', { id: p.id, model: 'normal', enabled: false });
    expect(core.require<any>('providers', p.id).models).toContain('normal');
    await expect(
      core.execute('agent.create', { name: 'Unavailable', provider: p.id, model: 'normal' }),
    ).rejects.toThrow('enabled provider');
    await core.execute('provider.modelUse', { id: p.id, model: 'normal', enabled: true });
    const a = await core.execute('agent.create', {
      name: 'Assigned',
      provider: p.id,
      model: 'one',
    });
    await expect(
      core.execute('provider.accountAssign', {
        agentId: a.id,
        accountId: second.accounts[0].id,
        model: 'one',
      }),
    ).rejects.toThrow('exposed');
    await core.execute('provider.accountAssign', {
      agentId: a.id,
      accountId: second.accounts[0].id,
      model: 'two',
    });
    await expect(core.execute('agent.update', { id: a.id, model: 'one' })).rejects.toThrow(
      'selected account',
    );
    await expect(
      core.execute('provider.modelUse', { id: p.id, model: 'two', enabled: false }),
    ).rejects.toThrow('assignments');
    expect(selectedAccount(core, core.require('agents', a.id))?.id).toBe(second.accounts[0].id);
    // An assigned request (even a failed one) must not rotate the independent legacy pool.
    await core.execute('provider.accounts', { id: p.id, keys: ['first-key', 'second-key'] });
    const cursor = core.store.get<any>('providerPools', p.id).next;
    await expect(
      runtime.external!(
        core.require('agents', a.id),
        {
          id: 'failed-assigned',
          conversationId: a.id,
          text: 'fixture',
          createdAt: Date.now(),
        } as any,
        () => {},
        new AbortController().signal,
      ),
    ).rejects.toThrow();
    expect(core.store.get<any>('providerPools', p.id).next).toBe(cursor);

    const other = await core.execute('provider.save', {
      name: 'Other',
      baseUrl: p.baseUrl,
      models: ['one'],
    });
    await core.execute('agent.update', { id: a.id, provider: other.id, model: 'one' });
    core.store.put('agents', { ...core.require<any>('agents', a.id), status: 'working' });
    await core.execute('agent.update', { id: a.id, provider: p.id, model: 'two' });
    await expect(core.execute('agent.update', { id: a.id, model: 'one' })).rejects.toThrow(
      'selected account',
    );
    core.store.put('agents', {
      ...core.require<any>('agents', a.id),
      status: 'idle',
      provider: p.id,
      model: 'two',
      pendingProvider: undefined,
      pendingModel: undefined,
    });
    expect(contextPolicy(core, a).tokens).toBe(200000);
    await core.execute('provider.context', { id: p.id, mode: 'size', tokens: 240000 });
    await core.execute('provider.context', { id: p.id, mode: 'model' });
    expect(contextPolicy(core, a)).toMatchObject({ mode: 'model', tokens: 240000 });
    await core.execute('provider.context', { id: p.id, mode: 'size' });
    expect(contextPolicy(core, a)).toMatchObject({ mode: 'size', tokens: 240000 });
    await expect(
      core.execute('provider.context', { id: p.id, mode: 'size', tokens: 12 }),
    ).rejects.toThrow();
    await expect(
      core.execute('provider.save', { ...p, baseUrl: p.baseUrl + '/changed' }),
    ).rejects.toThrow('separate provider');
    const unused = await core.execute('provider.save', {
      name: 'Unused',
      baseUrl: p.baseUrl,
      models: ['normal'],
    });
    const unusedAccount = (
      await core.execute('provider.accountAdd', { id: unused.id, apiKey: 'first-key' })
    ).accounts[0];
    await core.execute('provider.delete', { id: unused.id });
    expect(core.store.get('providerAccounts', unusedAccount.id)).toBeUndefined();
    expect(secrets.get('account-' + unusedAccount.id)).toBeUndefined();
    secrets.remove('account-' + second.accounts[0].id);
    await expect(
      runtime.external!(
        core.require('agents', a.id),
        { id: 'missing-key', text: 'Do not send' } as any,
        () => {},
        new AbortController().signal,
      ),
    ).rejects.toThrow('credential unavailable');
  } finally {
    runtime.close();
    core.store.close();
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});

it('retains the legacy 16000-token fallback for an existing agent without a stored window or provider policy', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-legacy-window-'));
  const core = new Core(new Store(dir));
  try {
    const created = await core.execute('agent.create', { name: 'Legacy agent' });
    const { contextWindow: _, ...legacy } = created;
    core.store.put('agents', legacy);
    expect(contextPolicy(core, core.require('agents', legacy.id))).toMatchObject({
      mode: 'size',
      tokens: 16000,
    });
    await core.execute('agent.update', { id: legacy.id, name: 'Renamed legacy agent' });
    expect(contextPolicy(core, core.require('agents', legacy.id)).tokens).toBe(16000);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a new agent without a budget keeps the 16000-token effective value; an explicit budget wins', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-default-window-'));
  const core = new Core(new Store(dir));
  try {
    const plain = await core.execute('agent.create', { name: 'No budget' });
    expect(plain.contextWindow).toBe(16000);
    expect(contextPolicy(core, core.require('agents', plain.id)).tokens).toBe(16000);
    const explicit = await core.execute('agent.create', { name: 'Explicit', contextWindow: 64000 });
    expect(explicit.contextWindow).toBe(64000);
    expect(contextPolicy(core, core.require('agents', explicit.id)).tokens).toBe(64000);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('keeps a legacy agent context budget through backup preview and restore', async () => {
  const { registerBackup } = await import('../server/backup');
  const root = mkdtempSync(join(tmpdir(), 'agentdesk-legacy-backup-'));
  const source = new Core(new Store(join(root, 'source')));
  const destination = new Core(new Store(join(root, 'destination')));
  registerBackup(source);
  registerBackup(destination);
  try {
    const created = await source.execute('agent.create', { name: 'Legacy backup' });
    const { contextWindow: _, ...legacy } = created;
    source.store.put('agents', legacy);
    const backup = await source.execute('workspace.backup');
    await destination.execute('workspace.preview', { backup });
    await destination.execute('workspace.restore', { backup });
    expect(contextPolicy(destination, destination.require('agents', legacy.id)).tokens).toBe(16000);
  } finally {
    source.store.close();
    destination.store.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it('keeps per-agent windows when toggling an unset provider policy', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-policy-toggle-'));
  const core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  try {
    registerProviders(core, new Secrets(core.store), runtime, {});
    const first = await core.execute('agent.create', { name: 'Legacy' });
    const { contextWindow: _, ...legacy } = first;
    core.store.put('agents', legacy);
    const explicit = await core.execute('agent.create', { name: 'Explicit' });
    core.store.put('agents', { ...explicit, contextWindow: 64000 });
    expect(
      (await core.execute('provider.preferences', { id: first.provider })).context.tokens,
    ).toBeUndefined();
    await core.execute('provider.context', { id: first.provider, mode: 'model' });
    await core.execute('provider.context', { id: first.provider, mode: 'size' });
    expect(contextPolicy(core, core.require('agents', first.id)).tokens).toBe(16000);
    expect(contextPolicy(core, core.require('agents', explicit.id)).tokens).toBe(64000);
    await core.execute('provider.context', { id: first.provider, mode: 'size', tokens: 120000 });
    expect(contextPolicy(core, core.require('agents', first.id)).tokens).toBe(120000);
  } finally {
    runtime.close();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
