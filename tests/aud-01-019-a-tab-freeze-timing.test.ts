import { it, expect } from 'vitest';
import { tabAutomationState, TAB_LIMITS, type TabInput } from '../server/browser-tab-state';

// AUD-01-019-A: a hidden inactive tab freezes after 120 s and sleeps after 900 s (300 s under memory pressure).
// Tabs with a protected flag keep their protected state.
const none = { debuggerLease: false, secretProtected: false, takeover: false, userControl: false, recording: false };
const tab = (flags = none): TabInput => ({ id: 't', lastActiveAt: 0, flags });

it('the timings are 120 s freeze, 900 s sleep, 300 s sleep under pressure', () => {
  expect(TAB_LIMITS.freezeAfterMs).toBe(120_000);
  expect(TAB_LIMITS.sleepAfterMs).toBe(900_000);
  expect(TAB_LIMITS.sleepAfterPressureMs).toBe(300_000);
});

it('an inactive tab freezes at 120 s and sleeps at 900 s', () => {
  expect(tabAutomationState(tab(), 119_999, false)).toBe('Idle Awake');
  expect(tabAutomationState(tab(), 120_000, false)).toBe('Idle Frozen');
  expect(tabAutomationState(tab(), 899_999, false)).toBe('Idle Frozen');
  expect(tabAutomationState(tab(), 900_000, false)).toBe('Sleeping');
});

it('under memory pressure the tab sleeps at 300 s', () => {
  expect(tabAutomationState(tab(), 300_000, true)).toBe('Sleeping');
});

it('a protected tab keeps its protected state at any idle time', () => {
  expect(tabAutomationState(tab({ ...none, recording: true }), 1_000_000, false)).toBe('Video Recording');
});
