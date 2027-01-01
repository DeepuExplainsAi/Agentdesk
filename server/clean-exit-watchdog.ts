// Spec file 04 (AUD-04-019-A): POSIX clean-exit watchdog. Armed once teardown has committed. A detached child waits
// the delay, then force-terminates the process if it is still alive and records that it did. If the process already
// exited, the child does nothing. The open handles are captured at arm time so a hang can be diagnosed.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const CLEAN_EXIT_WATCHDOG_MS = 10_000;

export type WatchdogPlan =
  | { kind: 'skip' }
  | { kind: 'arm'; command: string; args: string[]; detached: true; handlesPath: string };

export function cleanExitWatchdogPlan(input: {
  platform: string;
  pid: number;
  dataDir: string;
  delayMs?: number;
}): WatchdogPlan {
  if (input.platform === 'win32') return { kind: 'skip' };
  const forcedPath = join(input.dataDir, 'exit-watchdog-forced.json');
  return {
    kind: 'arm',
    command: process.execPath,
    args: ['-e', watchdogScript(), String(input.pid), String(input.delayMs ?? CLEAN_EXIT_WATCHDOG_MS), forcedPath],
    detached: true,
    handlesPath: join(input.dataDir, 'exit-watchdog-handles.json'),
  };
}

/** Child-side script. argv: pid, delayMs, forcedRecordPath. Uses only node built-ins. */
export function watchdogScript(): string {
  return [
    "const fs = require('node:fs');",
    'const [pid, delay, record] = [Number(process.argv[1]), Number(process.argv[2]), process.argv[3]];',
    'setTimeout(() => {',
    '  let alive = true;',
    '  try { process.kill(pid, 0); } catch (e) { alive = e.code === "EPERM"; }',
    '  if (!alive) process.exit(0);',
    '  fs.writeFileSync(record, JSON.stringify({ pid, forcedAt: Date.now() }));',
    "  try { process.kill(pid, 'SIGKILL'); } catch (e) {}",
    '  process.exit(0);',
    '}, delay);',
  ].join('\n');
}

/** Arms the watchdog from the teardown point. Returns the spawned child, or undefined when skipped. */
export function armCleanExitWatchdog(input: {
  platform: string;
  pid: number;
  dataDir: string;
  writeFile?: (path: string, text: string) => void;
  handles?: () => unknown[];
}) {
  const plan = cleanExitWatchdogPlan(input);
  if (plan.kind === 'skip') return undefined;
  const snapshot = input.handles ? input.handles() : [];
  (input.writeFile ?? ((p, t) => writeFileSync(p, t)))(
    plan.handlesPath,
    JSON.stringify({ pid: input.pid, capturedAt: Date.now(), handles: snapshot.map((h) => String((h as { constructor?: { name?: string } })?.constructor?.name ?? typeof h)) }),
  );
  const child = spawn(plan.command, plan.args, { detached: true, stdio: 'ignore' });
  child.unref();
  return child;
}
