import { it, expect } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runJsonLines, setProcessTableForTests, type Definition } from '../server/runner';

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

function fixture(dir: string, mode = 'finish') {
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

function cleanup(path: string, dir: string) {
  try {
    const pids = JSON.parse(readFileSync(path, 'utf8')) as { holder: number };
    if (running(pids.holder)) process.kill(pids.holder, 'SIGKILL');
  } catch {
    // The fixture may not have started.
  }
  rmSync(dir, { recursive: true, force: true });
}

it.skipIf(!posix)(
  'a same-group worker that holds the pipe is stopped before the lease is released',
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agentdesk-same-group-'));
    const { def, path } = fixture(dir);
    try {
      await runJsonLines(def, {}, () => {}, new AbortController().signal, {}, 5000);
      const pids = JSON.parse(readFileSync(path, 'utf8')) as { holder: number };
      // Current head releases the lease while this worker keeps running with host permissions.
      expect(running(pids.holder)).toBe(false);
    } finally {
      cleanup(path, dir);
    }
  },
);

it.skipIf(!posix)(
  'an unprovable leftover process is a named limitation in the audit log, not a silent release',
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agentdesk-unproven-'));
    const { def, path } = fixture(dir);
    const records: unknown[] = [];
    // Simulates a platform where the runner cannot enumerate process groups.
    setProcessTableForTests(() => undefined);
    try {
      await expect(
        runJsonLines(def, {}, () => {}, new AbortController().signal, {}, 5000, 1000000, {
          ready: () => {},
          leftover: (record) => records.push(record),
        }),
      ).rejects.toThrow(/leftover process could not be proven stopped.*audit log/);
      expect(records).toEqual([expect.objectContaining({ reason: 'ownership-unknown' })]);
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
    const pids = JSON.parse(readFileSync(path, 'utf8')) as { holder: number };
    expect(running(pids.holder)).toBe(false);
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
