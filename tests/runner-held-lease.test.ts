import { it, expect, vi, afterEach, beforeEach } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { registerRunner, setProcessTableForTests, type ProcessRow } from '../server/runner';

// A stop that cannot be proven keeps the provider lease. The next queued turn waits until the
// leftover is gone, so two workers never run on the same provider place.
const posix = process.platform !== 'win32';

function realRows(): ProcessRow[] {
  return readdirSync('/proc')
    .filter((entry) => /^\d+$/.test(entry))
    .flatMap((entry) => {
      try {
        const stat = readFileSync(`/proc/${entry}/stat`, 'utf8');
        const close = stat.lastIndexOf(')');
        const fields = stat.slice(close + 2).split(' ');
        return [
          {
            pid: Number(entry),
            pgid: Number(fields[2]),
            state: fields[0],
            start: fields[19],
            name: stat.slice(stat.indexOf('(') + 1, close),
          },
        ];
      } catch {
        return [];
      }
    });
}

let core: Core, runtime: Runtime, dir: string;

beforeEach(() => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  dir = mkdtempSync(join(tmpdir(), 'runner-held-lease-'));
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  registerProviders(core, new Secrets(core.store), runtime, {});
  registerRunner(core, new Secrets(core.store), runtime);
});

afterEach(() => {
  setProcessTableForTests();
  vi.unstubAllEnvs();
  runtime.close();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const launches = () =>
  existsSync(join(dir, 'launches.log'))
    ? readFileSync(join(dir, 'launches.log'), 'utf8').split('\n').filter(Boolean)
    : [];

async function waitFor(check: () => boolean, ms: number) {
  const end = Date.now() + ms;
  while (!check() && Date.now() < end) await new Promise((r) => setTimeout(r, 100));
  return check();
}

it.skipIf(!posix)(
  'a failed stop proof with a live same-group member blocks the next turn until it is gone',
  async () => {
    let ghost = true;
    // The first turn's leader is read from its launch record; a ghost row in its group is a live
    // member that the turn cannot stop, so the stop cannot be proven.
    setProcessTableForTests(() => {
      const rows = realRows();
      const [first] = launches();
      if (ghost && first) {
        const leader = Number(first.split(' ')[1]);
        rows.push({ pid: 2147483646, pgid: leader, state: 'S', start: '', name: 'ghost' });
      }
      return rows;
    });
    const runner = await core.execute('runner.save', {
      name: 'Lease probe',
      command: process.execPath,
      args: [resolve('tests/fixtures/runner-lease-probe.mjs'), join(dir, 'launches.log')],
      models: ['fixture'],
      enabled: true,
    });
    const first = await core.execute('agent.create', {
      name: 'First',
      provider: runner.id,
      model: 'fixture',
    });
    const second = await core.execute('agent.create', {
      name: 'Second',
      provider: runner.id,
      model: 'fixture',
    });
    await core.execute('message.send', {
      agentId: first.id,
      clientMessageId: 'lease-first',
      text: 'First',
    });
    expect(await waitFor(() => launches().length === 1, 10000)).toBe(true);
    await core.execute('message.send', {
      agentId: second.id,
      clientMessageId: 'lease-second',
      text: 'Second',
    });
    // The leftover is still there: the queued turn must not take the provider place.
    await new Promise((r) => setTimeout(r, 2500));
    expect(launches().length).toBe(1);
    // The leftover is gone: the lease is released and the queued turn runs.
    ghost = false;
    expect(await waitFor(() => launches().length === 2, 10000)).toBe(true);
  },
  40000,
);
