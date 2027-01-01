// Spec file 03 row (AUD-03-074-A): the stuck-setup restart marker. Schema version 1, atomic JSON.
// Stores the OS boot identifier of the last forced self-restart, so a headless setup stall restarts at most
// once per boot session. Decision comes from bootHangAction (server/boot-hang.ts).
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { bootHangAction } from './boot-hang';

export type StuckSetupMarker = { schemaVersion: 1; restartedBootId: string | null };

const DEFAULT: StuckSetupMarker = { schemaVersion: 1, restartedBootId: null };

/** A missing, corrupt or unknown-version file reads as no restart recorded. */
export function readStuckSetupMarker(file: string): StuckSetupMarker {
  if (!existsSync(file)) return { ...DEFAULT };
  try {
    const v = JSON.parse(readFileSync(file, 'utf8'));
    if (v && v.schemaVersion === 1 && (typeof v.restartedBootId === 'string' || v.restartedBootId === null))
      return { schemaVersion: 1, restartedBootId: v.restartedBootId };
    return { ...DEFAULT };
  } catch {
    return { ...DEFAULT };
  }
}

export function recordForcedRestart(file: string, bootId: string): void {
  const tmp = file + '.tmp';
  const marker: StuckSetupMarker = { schemaVersion: 1, restartedBootId: bootId };
  writeFileSync(tmp, JSON.stringify(marker, null, 2));
  renameSync(tmp, file);
}

export function stuckSetupAction(
  file: string,
  input: { startedAt: number; now: number; ready: boolean; bootId: string },
): 'none' | 'wait' | 'restart' {
  return bootHangAction({ ...input, restartedBootId: readStuckSetupMarker(file).restartedBootId });
}
