import { it, expect } from 'vitest';
import { preflightHolds, channelCeiling } from '../server/preflight-decision';

// Spec file 01 section 7.2 (AUD-03-112): a multi-task agent's channel lane ceiling is the larger of 1 and the agent
// task limit minus its active task turns. A channel turn waits while the channel lane is at that ceiling.
const idle = { conversationActive: false, providerHeld: false, previewPending: false, compacting: false };

it('the channel ceiling is the task limit minus active task turns, never below 1', () => {
  expect(channelCeiling(4, 1)).toBe(3);
  expect(channelCeiling(2, 5)).toBe(1);
  expect(channelCeiling(16, 0)).toBe(16);
});

it('a saturated channel lane holds channel turns; an unsaturated one does not', () => {
  expect(preflightHolds({ ...idle, channelSaturated: true }).has('channel-turn')).toBe(true);
  expect(preflightHolds({ ...idle, channelSaturated: false }).has('channel-turn')).toBe(false);
  expect(preflightHolds(idle).has('channel-turn')).toBe(false);
});
