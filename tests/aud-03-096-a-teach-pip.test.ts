import { it, expect } from 'vitest';
import { appendTaughtStep, TAUGHT_STEP_LIMIT } from '../server/browser-teaching';
import { pipRectAllowed } from '../server/browser-bounds';

// AUD-03-096-A: a teaching session keeps at most 200 interactive demonstration steps; a 201st is refused and the
// earlier steps stay as they are. A picture-in-picture rectangle on a tab must have positive size and coordinates
// within the 100000 bound, and its size must fit the viewport limits.
it('keeps at most 200 taught steps and refuses the 201st without changing the list', () => {
  expect(TAUGHT_STEP_LIMIT).toBe(200);
  let steps: { n: number }[] = [];
  for (let i = 0; i < 200; i++) {
    const r = appendTaughtStep(steps, { n: i });
    expect(r.ok).toBe(true);
    steps = r.steps;
  }
  const refused = appendTaughtStep(steps, { n: 200 });
  expect(refused.ok).toBe(false);
  expect(refused.steps).toHaveLength(200);
  expect(refused.steps[199]).toEqual({ n: 199 });
});

it('accepts a PiP rectangle inside the bounds and refuses a zero-size or out-of-range one', () => {
  expect(pipRectAllowed({ x: 0, y: 0, width: 480, height: 270 })).toBe(true);
  expect(pipRectAllowed({ x: 100_000, y: -100_000, width: 1, height: 1 })).toBe(true);
  expect(pipRectAllowed({ x: 0, y: 0, width: 0, height: 270 })).toBe(false);
  expect(pipRectAllowed({ x: 100_001, y: 0, width: 480, height: 270 })).toBe(false);
  expect(pipRectAllowed({ x: 0, y: 0, width: 16_385, height: 270 })).toBe(false);
});
