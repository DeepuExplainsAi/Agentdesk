// Spec file 00 (AUD-00-267-A): the idle-tab reaper. Tabs idle past the threshold are unloaded.
// A tab under user takeover or capture protection is never reaped.
export const IDLE_REAP_MS = 900000;
export const IDLE_REAP_PRESSURE_MS = 300000;

export function idleThresholdMs(pressure: boolean): number {
  return pressure ? IDLE_REAP_PRESSURE_MS : IDLE_REAP_MS;
}

export type ReapableTab = { id: string; lastUsed: number; takeover: boolean; captureProtected: boolean };

export function reapCandidates(tabs: ReapableTab[], now: number, idleMs: number): string[] {
  return tabs
    .filter((tab) => !tab.takeover && !tab.captureProtected && now - tab.lastUsed >= idleMs)
    .map((tab) => tab.id);
}
