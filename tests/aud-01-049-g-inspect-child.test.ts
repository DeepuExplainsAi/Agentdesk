import { it, expect } from 'vitest';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectCommand } from '../server/runner';

// Spec file 00 row 151 (AUD-01-049): the probe (version and model inspection) is spawned by the utility child when the
// launcher starts one. The child's parent process is then the utility child, not the coordinator.
const node = process.execPath;
const def = (command: string, args: string[], cwd?: string) =>
  ({
    id: 'inspect-child',
    name: 'inspect',
    command,
    args,
    models: [],
    enabled: true,
    versionArgs: [],
    modelsArgs: [],
    persistent: false,
    cwd,
  }) as any;

it('runs the probe in a child that is not the coordinator process', async () => {
  const parent = await inspectCommand(def(node, ['-e', 'console.log(process.ppid)']), []);
  expect(parent).toMatch(/^\d+$/);
  expect(parent).not.toBe(String(process.pid));
}, 30000);

it('runs the probe in the requested working directory', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-inspect-cwd-'));
  try {
    const out = await inspectCommand(def(node, ['-e', 'console.log(process.cwd())'], dir), []);
    expect(out).toBe(realpathSync(dir));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);

it('refuses a probe that exits non-zero', async () => {
  await expect(inspectCommand(def(node, ['-e', 'process.exit(2)']), [])).rejects.toThrow(
    'Command inspection failed',
  );
}, 30000);

it('stops a probe past the output cap, and past the timeout', async () => {
  await expect(
    inspectCommand(def(node, ['-e', "process.stdout.write('y'.repeat(500))"]), [], {}, { timeoutMs: 10000, maxBytes: 100 }),
  ).rejects.toThrow('Inspection output limit');
  await expect(
    inspectCommand(def(node, ['-e', 'setTimeout(() => {}, 20000)']), [], {}, { timeoutMs: 300, maxBytes: 64000 }),
  ).rejects.toThrow('Command inspection timed out');
}, 60000);
