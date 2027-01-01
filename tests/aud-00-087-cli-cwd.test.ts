import { it, expect } from 'vitest';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerRunner, inspectCommand, type Definition } from '../server/runner';
import { depthSchemas } from '../shared/depth-contracts';

// Spec file 00, row 235 (Custom ACP Agent Editor Dialog): a local agent command accepts a working
// directory. It must be absolute and an existing folder. The run test uses /bin/pwd (POSIX only).
it('the runner contract accepts an optional working directory up to 1000 characters', () => {
  const save = depthSchemas['runner.save'];
  const base = { name: 'ACP', command: '/bin/true', models: ['m'] };
  expect(save.safeParse({ ...base, cwd: '/tmp' }).success).toBe(true);
  expect(save.safeParse({ ...base, cwd: 'x'.repeat(1001) }).success).toBe(false);
  expect(save.safeParse(base).success).toBe(true);
});

it('saves an absolute existing folder and refuses relative or missing folders', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-acp-cwd-'));
  const core = new Core(new Store(dir));
  try {
    registerRunner(core, new Secrets(core.store), new Runtime(core));
    const base = { name: 'ACP', command: '/bin/true', models: ['m'] };
    const missing = join(dir, 'work');
    await expect(core.execute('runner.save', { ...base, cwd: missing })).rejects.toThrow(/folder/i);
    mkdirSync(missing);
    const saved: any = await core.execute('runner.save', { ...base, cwd: missing });
    expect(core.store.get<any>('runners', saved.id).cwd).toBe(missing);
    await expect(core.execute('runner.save', { ...base, cwd: 'relative/path' })).rejects.toThrow(
      /absolute/i,
    );
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('runs the command in the saved working directory', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-acp-run-'));
  try {
    const def = {
      id: 'cwd-run',
      name: 'cwd',
      command: '/bin/pwd',
      args: [],
      models: ['m'],
      enabled: true,
      versionArgs: [],
      modelsArgs: [],
      cwd: dir,
    } as unknown as Definition;
    const out = await inspectCommand(def, []);
    expect(out.trim()).toBe(realpathSync(dir));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
