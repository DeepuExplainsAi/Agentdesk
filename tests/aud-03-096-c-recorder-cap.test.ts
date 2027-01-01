import { it, expect } from 'vitest';
import { recordInteractiveStep, TAUGHT_STEP_LIMIT } from '../server/browser-teaching';

// Spec file 03 (AUD-03-096): a taught browsing lesson keeps at most 200 saved interactive steps.
// The recorder used a 100-step cap; the spec limit is 200, and the recorder must refuse the 201st step.
it('the recorder accepts steps up to 200 and refuses the 201st', () => {
  expect(TAUGHT_STEP_LIMIT).toBe(200);
  const recording = { steps: Array.from({ length: 199 }, (_, i) => ({ n: i })) };
  const next = recordInteractiveStep(recording, { n: 199 });
  expect(next.steps).toHaveLength(200);
  expect(() => recordInteractiveStep(next, { n: 200 })).toThrow('Recording limit reached');
});
