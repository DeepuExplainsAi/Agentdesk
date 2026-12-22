import { it, expect } from 'vitest';
import { preflightHolds } from '../server/preflight-decision';

// Spec file 01 section 7.2 (AUD-03-112): a stopped turn that has not ended yet holds its lane (stopped-turn).
const idle = { conversationActive: false, providerHeld: false, previewPending: false, compacting: false };

it('a stopping turn holds its lane under stopped-turn; a turn that is not stopping does not', () => {
  expect(preflightHolds({ ...idle, stoppedTurn: true }).has('stopped-turn')).toBe(true);
  expect(preflightHolds({ ...idle, stoppedTurn: false }).has('stopped-turn')).toBe(false);
  expect(preflightHolds(idle).has('stopped-turn')).toBe(false);
});
