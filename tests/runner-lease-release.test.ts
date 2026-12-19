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
import { actors } from '../server/request-context';
import type { Identity } from '../server/auth';

// An operator releases a lease held on an unproven stop. The release is one command, refused for
// members, and recorded in the audit log with the actor who released it.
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

const owner: Identity = {
  id: 'user-owner',
  email: 'owner@example.test',
  role: 'owner',
  agentIds: [],
} as Identity;
const member: Identity = { ...owner, id: 'user-member', role: 'member' } as Identity;

let core: Core, runtime: Runtime, dir: string, ghost: boolean;

beforeEach(() => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  dir = mkdtempSync(join(tmpdir(), 'runner-lease-release-'));
  ghost = true;
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  registerProviders(core, new Secrets(core.store), runtime, {});
  registerRunner(core, new Secrets(core.store), runtime);
  setProcessTableForTests(() => {
    const rows = realRows();
    const [first] = launches();
    if (ghost && first) {
      const leader = Number(first.split(' ')[1]);
      rows.push({ pid: 2147483646, pgid: leader, state: 'S', start: '', name: 'ghost' });
    }
    return rows;
  });
});

afterEach(async () => {
  // Clear the simulated leftover so any held turn settles before the store closes.
  ghost = false;
  await new Promise((r) => setTimeout(r, 2500));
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

async function holdProvider() {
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
    clientMessageId: 'hold-first',
    text: 'First',
  });
  expect(await waitFor(() => launches().length === 1, 10000)).toBe(true);
  await core.execute('message.send', {
    agentId: second.id,
    clientMessageId: 'hold-second',
    text: 'Second',
  });
  await new Promise((r) => setTimeout(r, 1500));
  expect(launches().length).toBe(1);
  return runner;
}

it.skipIf(!posix)(
  'an owner releases a held lease: the queued turn runs and the audit log names the owner',
  async () => {
    const runner = await holdProvider();
    ghost = false; // the leftover is gone; the operator releases now rather than waiting
    await actors.run(owner, () => core.execute('runner.releaseLease', { id: runner.id }));
    expect(await waitFor(() => launches().length === 2, 10000)).toBe(true);
    const rows = core.store.db
      .prepare("SELECT actor,action,target FROM audit_log WHERE action='runner.lease.released'")
      .all() as { actor: string; action: string; target: string }[];
    expect(rows).toEqual([{ actor: owner.id, action: 'runner.lease.released', target: runner.id }]);
  },
  40000,
);

it.skipIf(!posix)(
  'a member cannot release a held lease; the lease stays held and nothing is audited as released',
  async () => {
    const runner = await holdProvider();
    await expect(
      actors.run(member, () => core.execute('runner.releaseLease', { id: runner.id })),
    ).rejects.toThrow('Administrator role required');
    await new Promise((r) => setTimeout(r, 1500));
    expect(launches().length).toBe(1);
    expect(
      core.store.db
        .prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action='runner.lease.released'")
        .get(),
    ).toEqual({ n: 0 });
  },
  40000,
);

it.skipIf(!posix)('releasing with no held lease is refused', async () => {
  ghost = false;
  const runner = await core.execute('runner.save', {
    name: 'Idle probe',
    command: process.execPath,
    args: [resolve('tests/fixtures/runner-lease-probe.mjs'), join(dir, 'launches.log')],
    models: ['fixture'],
    enabled: true,
  });
  await expect(
    actors.run(owner, () => core.execute('runner.releaseLease', { id: runner.id })),
  ).rejects.toThrow('No held lease');
});
