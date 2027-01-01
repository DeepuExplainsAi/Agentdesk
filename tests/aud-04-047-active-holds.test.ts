import { it, expect } from 'vitest';
import { laneMayDrain, preflightHolds } from '../server/preflight-decision';

// Spec file 04 row 47 (AUD-04-047): an active turn holds the queued work of its conversation, for every turn kind.
// Proof test: the active-turn hold is computed from the conversation alone, not from the lane, so each lane is held.
// It passes on first run (not red first; disclosed).
const lanes = ['main', 'task', 'channel', 'messaging'] as const;
const idle = { conversationActive: false, providerHeld: false, previewPending: false, compacting: false };

it('an active turn holds queued work in every lane of its conversation', () => {
  for (const lane of lanes) {
    const holds = preflightHolds({ ...idle, conversationActive: true });
    expect(holds.has('active-turn'), lane).toBe(true);
    expect(laneMayDrain(holds), lane).toBe(false);
  }
});

it('without an active turn, a lane with no other hold may drain in every lane', () => {
  for (const lane of lanes) {
    expect(laneMayDrain(preflightHolds(idle)), lane).toBe(true);
  }
});
