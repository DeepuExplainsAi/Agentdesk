import { it, expect, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { GROUP_LIMITATION, runJsonLines, type Definition } from '../server/runner';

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
      // The detached descendant keeps the pipe open, so the turn cannot prove it stopped.
      // That is a named limitation, never a silent lease release.
      await expect(
        runJsonLines(def, {}, () => {}, new AbortController().signal, {}, 3000),
      ).rejects.toThrow(GROUP_LIMITATION);
      pids = JSON.parse(readFileSync(path, 'utf8'));
      expect(kill.mock.calls.some(([pid]) => pid === -pids!.parent)).toBe(false);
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
