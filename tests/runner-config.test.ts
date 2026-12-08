import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerRunner } from '../server/runner';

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

it('keeps a coherent executable, arguments and environment if the provider is edited during preparation', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-runner-config-'));
  const core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    secrets = new Secrets(core.store);
  registerRunner(core, secrets, runtime);
  let enter!: () => void, release!: () => void;
  const entered = new Promise<void>((r) => {
    enter = r;
  });
  gate.enter = enter;
  gate.resume = new Promise<void>((r) => {
    release = r;
  });
  try {
    const base = {
      name: 'Fixture',
      command: process.execPath,
      args: [resolve('tests/fixtures/runner-config.mjs'), 'old'],
      models: ['fixture'],
      enabled: true,
      env: { TEST_LABEL: 'old' },
    };
    const provider = await core.execute('runner.save', base);
    const agent = await core.execute('agent.create', {
      name: 'Fixture',
      provider: provider.id,
      model: 'fixture',
    });
    let output = '';
    const call = runtime.external!(
      agent,
      { id: 'fixture-delivery', conversationId: agent.id, text: 'fixture' } as any,
      (s) => {
        output += s;
      },
      new AbortController().signal,
    );
    await entered;
    await core.execute('runner.save', {
      ...base,
      id: provider.id,
      args: [base.args[0], 'new'],
      env: { TEST_LABEL: 'new' },
    });
    release();
    await call;
    expect(output).toBe('old:old');
  } finally {
    release();
    runtime.close();
    await runtime.settle();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
