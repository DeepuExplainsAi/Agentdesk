import { it, expect } from 'vitest';
import {
  navigationTimeoutMs,
  classifyNavigationFailure,
  paintNudgeDelayMs,
  DOM_QUIET_MS,
  NETWORK_QUIET_MS,
  SETTLE_BUSY_MAX_MS,
  SETTLE_POLL_MS,
  frameReadable,
} from '../server/navigation-settle';

// AUD-04-068-A: navigation timeouts, failure classification, paint nudges, quiet windows and frame skipping.
it('navigation times out at 10000 ms, or 30000 ms when an agent tab opens', () => {
  expect(navigationTimeoutMs('standard')).toBe(10_000);
  expect(navigationTimeoutMs('agent_open')).toBe(30_000);
});

it('a timeout after the document committed is distinct from a pre-commit load failure', () => {
  expect(classifyNavigationFailure({ committed: true })).toBe('committed_timeout');
  expect(classifyNavigationFailure({ committed: false })).toBe('pre_commit_failure');
});

it('paint nudges back off exponentially from 250 ms, capped at 2000 ms', () => {
  expect([0, 1, 2, 3, 4, 5].map(paintNudgeDelayMs)).toEqual([250, 500, 1_000, 2_000, 2_000, 2_000]);
});

it('the quiet windows and bounds match the spec', () => {
  expect(DOM_QUIET_MS).toBe(150);
  expect(NETWORK_QUIET_MS).toBe(100);
  expect(SETTLE_BUSY_MAX_MS).toBe(800);
  expect(SETTLE_POLL_MS).toBe(25);
});

it('gone or navigated frames are skipped, and frames past depth 8 are not read', () => {
  expect(frameReadable({ depth: 1, gone: false, navigated: false })).toBe(true);
  expect(frameReadable({ depth: 1, gone: true, navigated: false })).toBe(false);
  expect(frameReadable({ depth: 1, gone: false, navigated: true })).toBe(false);
  expect(frameReadable({ depth: 8, gone: false, navigated: false })).toBe(true);
  expect(frameReadable({ depth: 9, gone: false, navigated: false })).toBe(false);
});
