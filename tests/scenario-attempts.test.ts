import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { firstChunkStop, runScenarioAttempts } from '../scripts/scenario-attempts';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';

it('backs off and records every empty/rate-limited attempt and failing step', async () => {
  const sleeps: number[] = [];
  let model = 1;
  const result = await runScenarioAttempts({
    modelDigest: () => String(model),
    sideEffectFree: () => true,
    beforeRetry: async () => {
      model++;
    },
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    run: async ({ attempt, step }) => {
      step(attempt === 1 ? 'queue' : 'stream');
      if (attempt < 3) throw new Error(attempt === 1 ? 'HTTP 429' : 'Empty provider turn');
      return 'ready';
    },
  });
  expect(result.status).toBe('PASS');
  expect(result.attemptCount).toBe(3);
  expect(sleeps).toEqual([15000, 30000]);
  expect(result.attempts.map((r) => [r.status, r.modelDigest, r.step])).toEqual([
    ['FAIL', '1', 'queue'],
    ['FAIL', '2', 'stream'],
    ['PASS', '3', 'stream'],
  ]);
});
it('never replays after output/tool side effects or a functional assertion', async () => {
  for (const [safe, message] of [
    [false, 'HTTP 429'],
    [true, 'Requested stop did not stop delivery'],
  ] as const) {
    const result = await runScenarioAttempts({
      modelDigest: () => null,
      sideEffectFree: () => safe,
      run: async ({ step }) => {
        step('stop');
        throw new Error(message);
      },
    });
    expect(result.status).toBe('FAIL');
    expect(result.attemptCount).toBe(1);
    expect(result.attempts[0].step).toBe('stop');
  }
});
it('caps retries at three and reports retry setup failures', async () => {
  const common = {
    modelDigest: () => null,
    sideEffectFree: () => true,
    sleep: async () => {},
    run: async () => {
      throw new Error('Provider reported an error');
    },
  };
  const capped = await runScenarioAttempts(common);
  expect(capped.attemptCount).toBe(3);
  expect(capped.status).toBe('FAIL');
  const setup = await runScenarioAttempts({
    ...common,
    beforeRetry: async () => {
      throw new Error('idle failed');
    },
  });
  expect(setup.attemptCount).toBe(1);
  expect(setup.attempts[0].retryBlockedReason).toContain('Retry setup failed');
});
it('describes too-fast completion truthfully without claiming stop', () => {
  const gate = firstChunkStop(
    () => false,
    () => {
      throw new Error('must not stop');
    },
  );
  gate.observe();
  expect(gate.result.streamObserved).toBe(true);
  expect(gate.result.stopRequested).toBe(false);
  expect(gate.result.reason).toContain('too quickly');
});
it('observes fake-provider streaming before synchronous stop, persists stopped state across reopen', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'stream-stop-'));
  let core = new Core(new Store(dir));
  let hook = () => {};
  let active = '';
  const runtime = new Runtime(core);
  runtime.external = async (_agent, _delivery, delta, signal) => {
    active = _delivery.id;
    delta('fixture first chunk');
    hook();
    await new Promise<void>((resolve) => {
      if (signal.aborted) resolve();
      else signal.addEventListener('abort', () => resolve(), { once: true });
    });
  };
  try {
    core.store.put('providers', { id: 'fixture', enabled: true, models: ['fixture'] });
    const agent = await core.execute('agent.create', {
      name: 'Fixture',
      provider: 'fixture',
      model: 'fixture',
    });
    let interrupt: Promise<unknown> | undefined;
    let sawStreaming = false;
    const gate = firstChunkStop(
      () => core.getDelivery(active).status === 'running',
      () => {
        interrupt = core.execute('agent.interrupt', { id: agent.id });
      },
    );
    hook = () => {
      sawStreaming = core
        .snapshot()
        .messages.some((m) => m.status === 'streaming' && m.text === 'fixture first chunk');
      gate.observe();
    };
    const delivery = await core.execute('message.send', {
      agentId: agent.id,
      text: 'local fixture only',
      clientMessageId: 'stream-stop',
    });
    active = delivery.id;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        core.events.off('change', listener);
        reject(new Error('fixture stop timeout'));
      }, 3000);
      const listener = () => {
        if (runtime.active.size === 0 && core.getDelivery(delivery.id).status === 'stopped') {
          clearTimeout(timer);
          core.events.off('change', listener);
          resolve();
        }
      };
      core.events.on('change', listener);
      listener();
    });
    await interrupt;
    expect(sawStreaming).toBe(true);
    expect(gate.result.stopRequested).toBe(true);
    expect(core.getDelivery(delivery.id).status).toBe('stopped');
    runtime.close();
    core.store.close();
    core = new Core(new Store(dir));
    expect(core.getDelivery(delivery.id).status).toBe('stopped');
    expect(
      core
        .snapshot()
        .messages.some((m) => m.status === 'stopped' && m.text === 'fixture first chunk'),
    ).toBe(true);
  } finally {
    runtime.close();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
