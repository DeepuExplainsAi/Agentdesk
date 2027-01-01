import { it, expect } from 'vitest';
import { startUtilityChild } from '../server/utility-launcher';
import { runInChild } from '../server/child-run';

// Spec file 00 row 151 (AUD-01-049): one command run through a utility child returns its full output and exit code,
// and a run past its timeout or output cap is stopped with the inspection messages.
const node = process.execPath;
const limits = { timeoutMs: 10000, maxBytes: 64000 };

it('returns the complete stdout and the exit code once the process has exited', async () => {
  const child = await startUtilityChild();
  try {
    const result = await runInChild(
      child,
      node,
      ['-e', "console.log('first line'); console.log('second'); process.exit(4)"],
      { PATH: process.env.PATH || '' },
      limits,
    );
    expect(result).toEqual({ code: 4, stdout: 'first line\nsecond\n' });
  } finally {
    await child.close();
  }
}, 30000);

it('rejects with "Command not installed" when the command cannot be started', async () => {
  const child = await startUtilityChild();
  try {
    await expect(runInChild(child, '/nonexistent/agentdesk-missing-binary', [], {}, limits)).rejects.toThrow(
      'Command not installed',
    );
  } finally {
    await child.close();
  }
}, 30000);

it('stops a run that passes its timeout', async () => {
  const child = await startUtilityChild();
  try {
    await expect(
      runInChild(child, node, ['-e', 'setTimeout(() => {}, 20000)'], { PATH: process.env.PATH || '' }, {
        timeoutMs: 300,
        maxBytes: 64000,
      }),
    ).rejects.toThrow('Command inspection timed out');
  } finally {
    await child.close();
  }
}, 30000);

it('stops a run that writes past the output cap', async () => {
  const child = await startUtilityChild();
  try {
    await expect(
      runInChild(child, node, ['-e', "process.stdout.write('x'.repeat(500))"], { PATH: process.env.PATH || '' }, {
        timeoutMs: 10000,
        maxBytes: 100,
      }),
    ).rejects.toThrow('Inspection output limit');
  } finally {
    await child.close();
  }
}, 30000);
