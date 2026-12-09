import { it, expect } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runJsonLines, type Definition } from '../server/runner';

// The fixture starts a grandchild in its own process group (detached). It leaves the turn's group,
// so only the per-turn environment marker can find it. The turn must still stop it.
const posix = process.platform !== 'win32';

/** A zombie has exited; it no longer counts as a running process. */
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

it.skipIf(!posix)(
  'a grandchild that leaves the turn group is found by its turn marker and stopped',
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agentdesk-reparented-'));
    const pidFile = join(dir, 'grandchild.pid');
    const def: Definition = {
      id: 'fixture',
      name: 'fixture',
      command: process.execPath,
      args: [resolve('tests/fixtures/runner-leaked-pipe.mjs'), pidFile],
      models: ['fixture'],
      enabled: true,
      versionArgs: [],
      modelsArgs: [],
    };
    let pid = 0;
    try {
      await runJsonLines(def, {}, () => {}, new AbortController().signal, {}, 10000);
      pid = Number(readFileSync(pidFile, 'utf8'));
      expect(running(pid)).toBe(false);
    } finally {
      if (!pid && existsSync(pidFile)) pid = Number(readFileSync(pidFile, 'utf8'));
      if (pid > 0 && running(pid)) process.kill(pid, 'SIGKILL');
      rmSync(dir, { recursive: true, force: true });
    }
  },
  30000,
);
