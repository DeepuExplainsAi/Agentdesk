// Spec file 04 (AUD-04-095-A): failed install self-healing. An installer was launched for a pending version, but the app
// relaunched on an older version, so the update did not install. The caller then counts a failure and purges the
// updater cache so a bad package cannot loop. Pure detection; purge is a plain recursive removal.
import { rmSync } from 'node:fs';

export function failedInstallDetected(input: {
  pendingVersion: number | undefined;
  launchedAt: number | undefined;
  runningVersion: number;
}): boolean {
  if (input.pendingVersion === undefined || input.launchedAt === undefined) return false;
  return input.runningVersion < input.pendingVersion;
}

export function purgeUpdaterCache(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}
