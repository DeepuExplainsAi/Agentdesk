import { it, expect } from 'vitest';
import { preflightHolds, laneMayDrain } from '../server/preflight-decision';

// Spec file 01 section 7.2: the ordered pre-flight holds decide whether a queued lane may start.
// Four holds map to state the drain already reads: active conversation, held provider, pending preview, compaction.
const clear = { conversationActive: false, providerHeld: false, previewPending: false, compacting: false };

it('a clear lane may drain', () => {
  expect(laneMayDrain(preflightHolds(clear))).toBe(true);
});

it('each state raises its hold and blocks the drain', () => {
  expect([...preflightHolds({ ...clear, conversationActive: true })]).toEqual(['active-turn']);
  expect([...preflightHolds({ ...clear, providerHeld: true })]).toEqual(['provider-start']);
  expect([...preflightHolds({ ...clear, previewPending: true })]).toEqual(['pending-runtime']);
  expect([...preflightHolds({ ...clear, compacting: true })]).toEqual(['compaction']);
  for (const key of ['conversationActive', 'providerHeld', 'previewPending', 'compacting'] as const)
    expect(laneMayDrain(preflightHolds({ ...clear, [key]: true }))).toBe(false);
});
