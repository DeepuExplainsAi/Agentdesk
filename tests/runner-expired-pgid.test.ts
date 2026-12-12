import { it, expect, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runJsonLines, type Definition } from '../server/runner';

it.skipIf(process.platform === 'win32')(
  'never signals an expired process group after the direct child exits',
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agentdesk-expired-group-'));
    const path = join(dir, 'pids.json');
    const def: Definition = {
      id: 'fixture',
      name: 'fixture',
      command: process.execPath,
      args: [resolve('tests/fixtures/runner-exit-inherited-pipe.mjs'), path],
      models: ['fixture'],
      enabled: true,
      versionArgs: [],
      modelsArgs: [],
    };
    const kill = vi.spyOn(process, 'kill');
    let pids: { parent: number; descendant: number } | undefined;
    try {
      // The detached descendant holds the pipe, but it carries this turn's marker, so the turn finds
      // it and stops it by its own pid. The expired group is never signalled.
      await runJsonLines(def, {}, () => {}, new AbortController().signal, {}, 3000);
      pids = JSON.parse(readFileSync(path, 'utf8'));
      expect(kill.mock.calls.some(([pid]) => pid === -pids!.parent)).toBe(false);
      // Gone, or a zombie that has exited: neither counts as left running.
      const stat = (() => {
        try {
          return readFileSync(`/proc/${pids!.descendant}/stat`, 'utf8').split(') ')[1] || '';
        } catch {
          return 'Z';
        }
      })();
      expect(stat.startsWith('Z')).toBe(true);
    } finally {
      kill.mockRestore();
      if (!pids) {
        try {
          pids = JSON.parse(readFileSync(path, 'utf8'));
        } catch {}
      }
      if (pids) {
        try {
          process.kill(pids.descendant, 'SIGKILL');
        } catch {}
      }
      rmSync(dir, { recursive: true, force: true });
    }
  },
);
