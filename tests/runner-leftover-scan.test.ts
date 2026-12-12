import { it, expect } from 'vitest';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  LIFETIME_UNSUPPORTED,
  assertTurnSupported,
  parseMarkedProcesses,
  turnMarkedProcesses,
} from '../server/runner';

// `ps -axwwE` prints each process's environment after its command. The marker must match as a whole
// token, so one turn never claims another turn's process; zombies have exited and never count.
const psSample = [
  '  101   101 Ss   /bin/sh -c sleep 30 AGENTDESK_TURN_ID=abc-123 PATH=/usr/bin',
  '  102   101 S    sleep 30 AGENTDESK_TURN_ID=abc-1234 PATH=/usr/bin',
  '  103   103 S    node worker.js HOME=/Users/x',
  '  104   101 Z    defunct AGENTDESK_TURN_ID=abc-123',
].join('\n');

it('parses ps output with environments and matches only the whole marker token', () => {
  const rows = parseMarkedProcesses(psSample, 'abc-123');
  expect(rows.map((row) => row.pid)).toEqual([101]);
  expect(rows[0]).toMatchObject({ pid: 101, pgid: 101, state: 'Ss' });
});

// Platform variants run only on their own platform. The reason is printed when a variant is skipped,
// so a Linux run shows exactly what still needs a real machine (see GAPS.md and the platform notes).
const SKIP_NOTE = {
  darwin:
    'SKIPPED here (platform ' +
    process.platform +
    '): the macOS ps scan runs only on darwin. Run on a Mac: npx vitest run tests/runner-leftover-scan.test.ts --reporter=verbose. Notes: artifacts/r19-21/notes/c1-platform-runs.md',
  win32:
    'SKIPPED here (platform ' +
    process.platform +
    '): the Windows refusal runs only on win32. Run on Windows: npx vitest run tests/runner-leftover-scan.test.ts --reporter=verbose. Notes: artifacts/r19-21/notes/c1-platform-runs.md',
} as const;
for (const platform of ['darwin', 'win32'] as const)
  if (process.platform !== platform) console.log(SKIP_NOTE[platform]);

async function startMarked(mark: string) {
  const child = spawn('sleep', ['30'], {
    detached: true,
    env: { ...process.env, AGENTDESK_TURN_ID: mark },
    stdio: 'ignore',
  });
  await new Promise((resolve) => setTimeout(resolve, 200));
  return child;
}

it.runIf(process.platform === 'linux')(
  'the Linux scan finds a process started with the turn marker',
  async () => {
    const mark = randomUUID();
    const child = await startMarked(mark);
    try {
      expect(turnMarkedProcesses(mark)?.map((row) => row.pid)).toContain(child.pid);
    } finally {
      child.kill('SIGKILL');
    }
  },
);

it.runIf(process.platform === 'darwin')(
  'the macOS ps scan finds a process started with the turn marker',
  async () => {
    const mark = randomUUID();
    const child = await startMarked(mark);
    try {
      expect(turnMarkedProcesses(mark)?.map((row) => row.pid)).toContain(child.pid);
    } finally {
      child.kill('SIGKILL');
    }
  },
);

it.runIf(process.platform === 'win32')(
  'Windows has no marker scan, so CLI turns are refused before any leftover can exist',
  () => {
    expect(turnMarkedProcesses(randomUUID())).toBeUndefined();
    expect(() => assertTurnSupported()).toThrow(LIFETIME_UNSUPPORTED);
  },
);
