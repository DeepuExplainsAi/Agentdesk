import { it, expect } from 'vitest';
import { openTabsList } from '../server/browser-open-tabs';

// AUD-03-096-B: the browser state's open tabs list has Tab ID, Profile ID, Owner, URL, focus state and PiP rectangle.
// A PiP rectangle outside the bounds is not listed (the list keeps the tab, without a rectangle).
const keyOf = (agentId: string) => 'profile:' + agentId;

it('each open tab lists its id, profile, owner, url and focus state', () => {
  const [row] = openTabsList([{ id: 't1', agentId: 'a1', url: 'https://example.test/', focused: true }], keyOf);
  expect(row).toEqual({
    tabId: 't1',
    profileId: 'profile:a1',
    ownerId: 'a1',
    url: 'https://example.test/',
    focused: true,
    pip: undefined,
  });
});

it('a valid PiP rectangle is listed with its coordinates', () => {
  const [row] = openTabsList(
    [{ id: 't2', agentId: 'a1', url: 'https://example.test/', focused: false, pip: { x: 10, y: 20, width: 480, height: 270 } }],
    keyOf,
  );
  expect(row.pip).toEqual({ x: 10, y: 20, width: 480, height: 270 });
});

it('an oversized PiP rectangle is dropped from the list', () => {
  const [row] = openTabsList(
    [{ id: 't3', agentId: 'a1', url: 'https://example.test/', focused: false, pip: { x: 0, y: 0, width: 99999, height: 10 } }],
    keyOf,
  );
  expect(row.pip).toBeUndefined();
});
