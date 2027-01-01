// AUD-04-019-A: POSIX clean-exit watchdog. Armed after teardown commits; a detached child waits 10 s, records the
// open handles, and force-terminates the process if it is still alive.
import { describe, it, expect } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  CLEAN_EXIT_WATCHDOG_MS,
  cleanExitWatchdogPlan,
  watchdogScript,
} from '../server/clean-exit-watchdog';

describe('clean-exit watchdog plan', () => {
  it('waits 10 seconds after teardown', () => {
    expect(CLEAN_EXIT_WATCHDOG_MS).toBe(10_000);
  });

  it('is skipped on Windows, where the POSIX watchdog does not apply', () => {
    expect(cleanExitWatchdogPlan({ platform: 'win32', pid: 1, dataDir: '/tmp/x', delayMs: 10_000 })).toEqual({
      kind: 'skip',
    });
  });

  it('on POSIX, arms a detached child with the pid, delay and handles file', () => {
    const plan = cleanExitWatchdogPlan({ platform: 'linux', pid: 4242, dataDir: '/tmp/x', delayMs: 10_000 });
    expect(plan.kind).toBe('arm');
    if (plan.kind !== 'arm') return;
    expect(plan.args.slice(2)).toEqual(['4242', '10000', '/tmp/x/exit-watchdog-forced.json']);
    expect(plan.detached).toBe(true);
  });
});

describe('clean-exit watchdog script', () => {
  const dir = mkdtempSync(join(tmpdir(), 'exit-wd-'));

  it('force-terminates a hung target after the delay', async () => {
    const target = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
    const exited = new Promise<void>((resolve) => target.once('exit', () => resolve()));
    const handles = join(dir, 'hung-handles.json');
    const child = spawn(process.execPath, ['-e', watchdogScript(), String(target.pid), '200', handles], {
      stdio: 'ignore',
      detached: true,
    });
    child.unref();
    await exited;
    expect(target.signalCode).toBe('SIGKILL');
    expect(JSON.parse(readFileSync(handles, 'utf8')).pid).toBe(target.pid);
  }, 10_000);

  it('does nothing when the process already exited cleanly', async () => {
    const gone = spawnSync(process.execPath, ['-e', '']);
    expect(gone.status).toBe(0);
    const handles = join(dir, 'gone-handles.json');
    const r = spawnSync(process.execPath, ['-e', watchdogScript(), '999999', '50', handles], { timeout: 5000 });
    expect(r.status).toBe(0);
    expect(existsSync(handles)).toBe(false);
  });
});
