// Spec file 01, section 6.1 row 10: safe-mode trigger for headless servers. Pure. New module; the existing
// server/safe-mode.ts is unchanged.
export const SAFE_MODE_CRASH_LOOP = 3;

export function safeModeRequired(input: { consecutiveCrashes: number; newerDatabase: boolean }): boolean {
  return input.newerDatabase || input.consecutiveCrashes >= SAFE_MODE_CRASH_LOOP;
}
