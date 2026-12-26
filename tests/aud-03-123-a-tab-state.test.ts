import { it, expect } from 'vitest';
import { tabAutomationState, planTabStates, TAB_LIMITS, type TabInput } from '../server/browser-tab-state';

// Spec file 03 row 267 (AUD-03-123), slice A: embedded browser tab automation state. Idle tabs freeze their timers after 120 s
// and sleep (preview written to disk) after 900 s, or 300 s under memory pressure; at most 3 idle tabs stay awake. A tab with a
// debugger lease, secret input, takeover, user control or a recording is never frozen or slept.
const tab = (id: string, idleMs: number, flags: Partial<TabInput['flags']> = {}, now = 10_000_000): TabInput => ({
  id,
  lastActiveAt: now - idleMs,
  flags: { debuggerLease: false, secretProtected: false, takeover: false, userControl: false, recording: false, ...flags },
});

it('the limits match the spec', () => {
  expect(TAB_LIMITS).toEqual({ freezeAfterMs: 120_000, sleepAfterMs: 900_000, sleepAfterPressureMs: 300_000, maxAwakeIdle: 3 });
});

it('an idle tab is awake under 120 s, frozen from 120 s, and sleeping from 900 s', () => {
  const now = 10_000_000;
  expect(tabAutomationState(tab('a', 119_999, {}, now), now, false)).toBe('Idle Awake');
  expect(tabAutomationState(tab('a', 120_000, {}, now), now, false)).toBe('Idle Frozen');
  expect(tabAutomationState(tab('a', 900_000, {}, now), now, false)).toBe('Sleeping');
});

it('under memory pressure a tab sleeps at 300 s', () => {
  const now = 10_000_000;
  expect(tabAutomationState(tab('a', 299_999, {}, now), now, true)).toBe('Idle Frozen');
  expect(tabAutomationState(tab('a', 300_000, {}, now), now, true)).toBe('Sleeping');
});

it('a protected or in-use tab keeps its state however idle it is', () => {
  const now = 10_000_000;
  expect(tabAutomationState(tab('a', 5_000_000, { debuggerLease: true }, now), now, true)).toBe('Active Debugger Lease');
  expect(tabAutomationState(tab('a', 5_000_000, { secretProtected: true }, now), now, true)).toBe('Secret-Protected');
  expect(tabAutomationState(tab('a', 5_000_000, { takeover: true }, now), now, true)).toBe('User Takeover');
  expect(tabAutomationState(tab('a', 5_000_000, { userControl: true }, now), now, true)).toBe('User Control');
  expect(tabAutomationState(tab('a', 5_000_000, { recording: true }, now), now, true)).toBe('Video Recording');
});

it('no more than 3 idle tabs stay awake; the least recently active extra ones freeze', () => {
  const now = 10_000_000;
  const tabs = [tab('t1', 1_000, {}, now), tab('t2', 2_000, {}, now), tab('t3', 3_000, {}, now), tab('t4', 4_000, {}, now), tab('t5', 5_000, {}, now)];
  const states = planTabStates(tabs, now, false);
  expect(states).toEqual({ t1: 'Idle Awake', t2: 'Idle Awake', t3: 'Idle Awake', t4: 'Idle Frozen', t5: 'Idle Frozen' });
});

it('protected tabs do not count toward the awake cap', () => {
  const now = 10_000_000;
  const tabs = [
    tab('p', 1_000, { takeover: true }, now),
    tab('t1', 1_000, {}, now),
    tab('t2', 2_000, {}, now),
    tab('t3', 3_000, {}, now),
  ];
  expect(planTabStates(tabs, now, false)).toEqual({ p: 'User Takeover', t1: 'Idle Awake', t2: 'Idle Awake', t3: 'Idle Awake' });
});
