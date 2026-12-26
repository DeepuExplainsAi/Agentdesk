import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerRunner } from '../server/runner';

// Hash of a label, as the fixture reports it (the label is a runner secret value and is not printed raw).
const tag = (v: string) => createHash('sha256').update(v).digest('hex').slice(0, 12);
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

it.each(['executable', 'environment', 'both'] as const)(
  'refuses a stale %s configuration after an edit, then uses the replacement on retry',
  async (changed) => {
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
        command: changed === 'environment' ? process.execPath : join(dir, 'old-executable'),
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
        command: process.execPath,
        args: [base.args[0], changed === 'environment' ? 'old' : 'new'],
        env: { TEST_LABEL: changed === 'executable' ? 'old' : 'new' },
      });
      release();
      await expect(call).rejects.toThrow(
        'Runner configuration changed while preparing the turn. Please retry.',
      );
      expect(output).toBe('');
      await runtime.external!(
        agent,
        { id: 'fixture-retry', conversationId: agent.id, text: 'fixture' } as any,
        (s) => {
          output += s;
        },
        new AbortController().signal,
      );
      expect(output).toBe(
        `${tag(changed === 'environment' ? 'old' : 'new')}:${tag(changed === 'executable' ? 'old' : 'new')}`,
      );
    } finally {
      release();
      runtime.close();
      await runtime.settle();
      core.store.close();
      rmSync(dir, { recursive: true, force: true });
    }
  },
);
