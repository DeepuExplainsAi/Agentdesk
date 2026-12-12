import { it, expect, vi } from 'vitest';
import { spawn } from 'node:child_process';
import { runJsonLines } from '../server/runner';

vi.mock('node:child_process', async (original) => {
  const actual = await original<typeof import('node:child_process')>();
  return { ...actual, spawn: vi.fn(actual.spawn) };
});

it('never spawns an executable for a turn already cancelled during preparation', async () => {
  const abort = new AbortController();
  abort.abort();
  vi.mocked(spawn).mockClear();
  await expect(
    runJsonLines(
      {
        id: 'fixture',
        name: 'fixture',
        command: process.execPath,
        args: [],
        models: ['model'],
        enabled: true,
        versionArgs: [],
        modelsArgs: [],
      },
      {},
      () => {},
      abort.signal,
    ),
  ).rejects.toThrow('stopped');
  expect(spawn).not.toHaveBeenCalled();
});
