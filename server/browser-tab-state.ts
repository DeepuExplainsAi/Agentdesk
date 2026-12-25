// Spec file 03 row 267 (AUD-03-123-A): embedded browser tab automation state. Pure policy, no timers or I/O.
// Idle tabs freeze at 120 s and sleep at 900 s (300 s under memory pressure); at most 3 idle tabs stay awake, and the least
// recently active extra ones freeze. Tabs with a protection or an in-use flag keep their state and do not count as idle.
export const TAB_LIMITS = {
  freezeAfterMs: 120_000,
  sleepAfterMs: 900_000,
  sleepAfterPressureMs: 300_000,
  maxAwakeIdle: 3,
};

export type TabFlags = {
  debuggerLease: boolean;
  secretProtected: boolean;
  takeover: boolean;
  userControl: boolean;
  recording: boolean;
};
export type TabInput = { id: string; lastActiveAt: number; flags: TabFlags };
export type TabState =
  | 'Idle Awake'
  | 'Idle Frozen'
  | 'Sleeping'
  | 'Active Debugger Lease'
  | 'Secret-Protected'
  | 'User Takeover'
  | 'User Control'
  | 'Video Recording';

/** The protected state of a tab, in precedence order; null when the tab is idle. */
function protectedState(flags: TabFlags): TabState | null {
  if (flags.secretProtected) return 'Secret-Protected';
  if (flags.takeover) return 'User Takeover';
  if (flags.userControl) return 'User Control';
  if (flags.recording) return 'Video Recording';
  if (flags.debuggerLease) return 'Active Debugger Lease';
  return null;
}

function idleState(idleMs: number, memoryPressure: boolean): 'Idle Awake' | 'Idle Frozen' | 'Sleeping' {
  const sleepAt = memoryPressure ? TAB_LIMITS.sleepAfterPressureMs : TAB_LIMITS.sleepAfterMs;
  if (idleMs >= sleepAt) return 'Sleeping';
  if (idleMs >= TAB_LIMITS.freezeAfterMs) return 'Idle Frozen';
  return 'Idle Awake';
}

/** State of one tab when it is considered alone (no awake cap applied). */
export function tabAutomationState(tab: TabInput, nowMs: number, memoryPressure: boolean): TabState {
  return protectedState(tab.flags) ?? idleState(nowMs - tab.lastActiveAt, memoryPressure);
}

/** State of every tab, with the awake cap applied to idle tabs that would otherwise be awake. */
export function planTabStates(tabs: TabInput[], nowMs: number, memoryPressure: boolean): Record<string, TabState> {
  const states: Record<string, TabState> = {};
  const awake: TabInput[] = [];
  for (const tab of tabs) {
    const state = tabAutomationState(tab, nowMs, memoryPressure);
    states[tab.id] = state;
    if (state === 'Idle Awake') awake.push(tab);
  }
  // Keep the most recently active awake tabs; the rest freeze.
  awake.sort((a, b) => b.lastActiveAt - a.lastActiveAt);
  for (const extra of awake.slice(TAB_LIMITS.maxAwakeIdle)) states[extra.id] = 'Idle Frozen';
  return states;
}
