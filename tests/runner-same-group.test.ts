import { it, expect } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  GROUP_LIMITATION,
  runJsonLines,
  setLifetimeAnchorForTests,
  setProcessTableForTests,
  type Definition,
} from '../server/runner';

const posix = process.platform !== 'win32';

/** A zombie has exited; it no longer counts as a running worker. */
function running(pid: number) {
  try {
    process.kill(pid, 0);
  } catch {
    return false;
  }
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    return stat.slice(stat.lastIndexOf(')') + 2).split(' ')[0] !== 'Z';
  } catch {
    return true;
  }
}

function fixture(dir: string, mode: string) {
  const path = join(dir, 'pids.json');
  const def: Definition = {
    id: 'fixture',
    name: 'fixture',
    command: process.execPath,
    args: [resolve('tests/fixtures/runner-same-group-holder.mjs'), path, mode],
    models: ['fixture'],
    enabled: true,
    versionArgs: [],
    modelsArgs: [],
  };
  return { def, path };
}

type Pids = { parent: number; holder?: number; detached?: number };

function readPids(path: string): Pids | undefined {
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Pids) : undefined;
}

function cleanup(path: string, dir: string) {
  const pids = readPids(path);
  for (const pid of [pids?.holder, pids?.detached])
    if (pid && running(pid)) process.kill(pid, 'SIGKILL');
  rmSync(dir, { recursive: true, force: true });
}

it.skipIf(!posix)(
  'a same-group worker that holds the pipe is stopped before the lease is released',
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agentdesk-same-group-'));
    const { def, path } = fixture(dir, 'finish');
    try {
      await runJsonLines(def, {}, () => {}, new AbortController().signal, {}, 5000);
      expect(running(readPids(path)!.holder!)).toBe(false);
    } finally {
      cleanup(path, dir);
    }
  },
);

it.skipIf(!posix)(
  'a same-group worker and a detached inherited-pipe holder of this turn are both stopped',
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agentdesk-mixed-group-'));
    const { def, path } = fixture(dir, 'both');
    try {
      // The detached holder was started by this turn, so its turn marker finds it after it left the group.
      await runJsonLines(def, {}, () => {}, new AbortController().signal, {}, 5000);
      expect(running(readPids(path)!.holder!)).toBe(false);
      expect(running(readPids(path)!.detached!)).toBe(false);
    } finally {
      cleanup(path, dir);
    }
  },
);

it.skipIf(!posix)(
  'without a lifetime-bound group target the turn is refused before any process starts, with the reason shown',
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agentdesk-no-anchor-'));
    const { def, path } = fixture(dir, 'alone');
    setLifetimeAnchorForTests(false);
    try {
      await expect(
        runJsonLines(def, {}, () => {}, new AbortController().signal, {}, 5000),
      ).rejects.toThrow('the turn was not started');
      expect(existsSync(path)).toBe(false);
    } finally {
      setLifetimeAnchorForTests(true);
      cleanup(path, dir);
    }
  },
);

it.skipIf(!posix)(
  'an unreadable process table is a failed ownership proof: a clean exit with no pipes held is the named limitation, audited, never success',
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agentdesk-proof-failed-'));
    const { def, path } = fixture(dir, 'alone');
    const audited: string[] = [];
    setProcessTableForTests(() => undefined);
    try {
      await expect(
        runJsonLines(def, {}, () => {}, new AbortController().signal, {}, 5000, 1000000, {
          leftover: (record) => void audited.push(record.reason),
        }),
      ).rejects.toThrow(GROUP_LIMITATION);
      expect(audited).toEqual(['ownership-unknown']);
    } finally {
      setProcessTableForTests();
      cleanup(path, dir);
    }
  },
);

it.skipIf(!posix)('a user stop while the leader runs stops its whole process group', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-stop-group-'));
  const { def, path } = fixture(dir, 'stay');
  const controller = new AbortController();
  try {
    const run = runJsonLines(def, {}, () => {}, controller.signal, {}, 10000);
    await waitFor(() => existsSync(path));
    controller.abort();
    await expect(run).rejects.toThrow('Runner stopped');
    expect(running(readPids(path)!.holder!)).toBe(false);
  } finally {
    cleanup(path, dir);
  }
});

async function waitFor(check: () => boolean) {
  const end = Date.now() + 5000;
  while (!check()) {
    if (Date.now() > end) throw new Error('fixture did not start');
    await new Promise((r) => setTimeout(r, 20));
  }
}
