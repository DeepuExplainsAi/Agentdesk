import { it, expect } from 'vitest';
import { spawn } from 'node:child_process';
import { terminateGroup } from '../server/process-group';

// Spec file 04 row (AUD-04-046), slice A: a managed process group gets a graceful termination signal first, then a
// group-wide hard kill when it has not exited inside the grace window. The grace window is a parameter because the spec
// names no value; callers pass their own (the MCP stdio window is 2,000 ms).
const posix = process.platform !== 'win32';

it.runIf(posix)('a group that exits on the graceful signal is not hard-killed', async () => {
  const child = spawn('sh', ['-c', 'sleep 30'], { detached: true, stdio: 'ignore' });
  const outcome = await terminateGroup({ pgid: child.pid!, graceMs: 2000 });
  expect(outcome).toBe('exited');
});

it.runIf(posix)('a group that ignores the graceful signal is hard-killed after the grace window', async () => {
  const child = spawn('sh', ['-c', 'trap "" TERM; sleep 30'], { detached: true, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 200));
  const outcome = await terminateGroup({ pgid: child.pid!, graceMs: 300 });
  expect(outcome).toBe('killed');
});

it('the graceful signal is sent before the hard kill, with the injected clock and liveness', async () => {
  const sent: string[] = [];
  let alive = true;
  const outcome = await terminateGroup({
    pgid: 42,
    graceMs: 500,
    signal: (pgid, sig) => {
      sent.push(`${pgid}:${sig}`);
      if (sig === 'SIGKILL') alive = false;
    },
    alive: () => alive,
    sleep: async () => undefined,
  });
  expect(outcome).toBe('killed');
  expect(sent).toEqual(['42:SIGTERM', '42:SIGKILL']);
});
