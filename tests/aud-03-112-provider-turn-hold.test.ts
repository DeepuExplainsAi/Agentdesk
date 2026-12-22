import { it, expect } from 'vitest';
import { preflightHolds } from '../server/preflight-decision';

// Spec file 01 section 7.2 (AUD-03-112): a lane waits while a turn on its provider is awaiting provider start
// confirmation (provider-turn).
const idle = { conversationActive: false, providerHeld: false, previewPending: false, compacting: false };

it('a turn awaiting provider start confirmation holds the lanes of its provider; a confirmed start does not', () => {
  expect(preflightHolds({ ...idle, providerAwaitingStart: true }).has('provider-turn')).toBe(true);
  expect(preflightHolds({ ...idle, providerAwaitingStart: false }).has('provider-turn')).toBe(false);
  expect(preflightHolds(idle).has('provider-turn')).toBe(false);
});

import { launchClaimStuck, TURN_START_GRACE_MS } from '../server/drain-grace';

// The start wait is bounded by the 5-minute grace: after it, the claim counts as stuck and no longer holds lanes.
it('the provider-turn wait ends when the start grace window has passed', () => {
  const entry = { launchedAt: 0, started: false };
  expect(launchClaimStuck(entry, TURN_START_GRACE_MS - 1)).toBe(false);
  expect(launchClaimStuck(entry, TURN_START_GRACE_MS)).toBe(true);
});
