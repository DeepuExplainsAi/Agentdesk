import { it, expect, afterEach } from 'vitest';
import { join } from 'node:path';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { runJsonLines, stopPersistentProviders, stopOneShotTurns } from '../server/runner';
import { stopProcesses } from '../server/safe-mode';

const posix = process.platform !== 'win32';
const fixture = join(process.cwd(), 'tests/fixtures/persistent-provider.mjs');
const envFixture = join(process.cwd(), 'tests/fixtures/env-provider.mjs');
afterEach(() => stopPersistentProviders());

const def = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: id,
  command: process.execPath,
  args: [fixture],
  models: [],
  enabled: true,
  versionArgs: [],
  modelsArgs: [],
  persistent: true,
  ...extra,
});
const run = (
  d: any,
  input: unknown,
  env: NodeJS.ProcessEnv = {},
  onEvent: (e: any) => void = () => {},
) => runJsonLines(d, input, onEvent, new AbortController().signal, env, 10000);

it.skipIf(!posix)(
  'persistent children receive the saved provider environment, as one-shot children do (POSIX only)',
  async () => {
    const d = { ...def('env-persistent', { args: [envFixture] }) };
    let answer = '';
    await run(d, { prompt: 'env' }, { AGENTDESK_FIXTURE_VALUE: 'saved-value' }, (e) => {
      if (e.type === 'delta') answer += e.text;
    });
    expect(answer).toBe('saved-value');
  },
);

it('a changed launch configuration retires the pooled child and starts a fresh one', async () => {
  let pidA = '';
  await run(
    def('config-change'),
    { prompt: 'a' },
    {},
    (e) => e.type === 'delta' && (pidA = e.text),
  );
  let pidB = '';
  await run(
    def('config-change', { args: [fixture, '--changed'] }),
    { prompt: 'b' },
    {},
    (e) => e.type === 'delta' && (pidB = e.text),
  );
  expect(pidA).toMatch(/^\d+$/);
  expect(pidB).toMatch(/^\d+$/);
  expect(pidB).not.toBe(pidA);
});

it('an explicit provider error event rejects the turn', async () => {
  const d = def('error-event', { args: [join(process.cwd(), 'tests/fixtures/pool-provider.mjs')] });
  // Review 1: the worker's own error text is never shown; the turn fails with the neutral message.
  await expect(run(d, { mode: 'error-event' })).rejects.toThrow('Runner reported an error');
});

it.skipIf(!posix)(
  'the persistent pool is part of the production shutdown path (POSIX only)',
  async () => {
    let pid = '';
    await run(def('shutdown'), { prompt: 'x' }, {}, (e) => e.type === 'delta' && (pid = e.text));
    stopProcesses();
    await new Promise((r) => setTimeout(r, 300));
    expect(() => process.kill(Number(pid), 0)).toThrow();
  },
);

it.skipIf(!posix)(
  'uninstall stops a running one-shot turn that uses the runtime, and waits for it',
  async () => {
    const marker = join(mkdtempSync(join(tmpdir(), 'oneshot-')), 'started');
    const d = {
      id: 'oneshot-stop',
      name: 'oneshot-stop',
      command: process.execPath,
      args: [join(process.cwd(), 'tests/fixtures/slow-oneshot.mjs'), marker],
      models: [],
      enabled: true,
      versionArgs: [],
      modelsArgs: [],
    };
    const turn = run(d, { prompt: 'slow' }).catch((e) => e);
    for (let i = 0; i < 100 && !existsSync(marker); i++)
      await new Promise((r) => setTimeout(r, 20));
    await stopOneShotTurns('oneshot-stop');
    const result = await turn;
    expect(result).toBeInstanceOf(Error);
    writeFileSync(marker + '.done', 'done');
  },
);
