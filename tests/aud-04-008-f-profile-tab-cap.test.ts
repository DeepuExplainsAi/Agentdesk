import { it, expect } from 'vitest';
import { openTabsInSameProfile } from '../server/browser-tab-limit';
import { tabAllowed, BROWSER_BOUNDS } from '../server/browser-bounds';

// AUD-04-008 (tab clause): 25 browser tabs per profile, not 10 per agent. Agents on a dedicated profile count alone;
// agents on a shared profile count together.
const tabs = (agentId: string, n: number) => Array.from({ length: n }, () => ({ agentId }));

it('the tab cap per profile is 25', () => {
  expect(BROWSER_BOUNDS.tabsPerProfile).toBe(25);
});

it('a dedicated profile counts only its own agent tabs', () => {
  const keyOf = (agentId: string) => 'profile:' + agentId;
  const all = [...tabs('a1', 25), ...tabs('a2', 3)];
  expect(openTabsInSameProfile(all, 'a1', keyOf)).toBe(25);
  expect(tabAllowed(openTabsInSameProfile(all, 'a1', keyOf))).toBe(false);
  expect(openTabsInSameProfile(all, 'a2', keyOf)).toBe(3);
});

it('agents on a shared profile count tabs together', () => {
  const keyOf = () => 'shared';
  const all = [...tabs('a1', 15), ...tabs('a2', 10)];
  expect(openTabsInSameProfile(all, 'a2', keyOf)).toBe(25);
  expect(tabAllowed(openTabsInSameProfile(all, 'a2', keyOf))).toBe(false);
});
