import { it, expect } from 'vitest';
import { startUtilityChild } from '../server/utility-launcher';

// Spec file 00 row 151 (AUD-01-049): the utility child reports the spawned process's exit (code and signal) as an
// exit frame, and spawns with the environment the coordinator passes, never the coordinator's whole environment.
const node = process.execPath;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

it('reports the exit code of the spawned process to the coordinator', async () => {
  const child = await startUtilityChild();
  let exit: { code: number | null; signal: string | null } | undefined;
  child.onExit((code, signal) => (exit = { code, signal }));
  try {
    await child.request('spawn', { command: node, args: ['-e', 'process.exit(3)'] });
    for (let i = 0; i < 50 && !exit; i++) await wait(100);
    expect(exit).toEqual({ code: 3, signal: null });
  } finally {
    await child.close();
  }
}, 30000);

it('spawns with the environment the coordinator passes, and not the coordinator environment', async () => {
  process.env.AGENTDESK_EXIT_ENV_LEAK_CHECK = 'leaked';
  const child = await startUtilityChild();
  const out: string[] = [];
  let exited = false;
  child.onChunk((stream, data) => stream === 'stdout' && out.push(data));
  child.onExit(() => (exited = true));
  try {
    await child.request('spawn', {
      command: node,
      args: [
        '-e',
        "console.log(JSON.stringify([process.env.PASSED_VALUE || null, process.env.AGENTDESK_EXIT_ENV_LEAK_CHECK || null]))",
      ],
      env: { PASSED_VALUE: 'from-coordinator', PATH: process.env.PATH || '' },
    });
    for (let i = 0; i < 50 && !exited; i++) await wait(100);
    expect(JSON.parse(out.join('').trim())).toEqual(['from-coordinator', null]);
  } finally {
    delete process.env.AGENTDESK_EXIT_ENV_LEAK_CHECK;
    await child.close();
  }
}, 30000);
