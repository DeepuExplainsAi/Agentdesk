import { it, expect } from 'vitest';
import { planStacks } from '../scripts/r19-21/probe-plan.mts';

it('gives each device scale its own stack, so the 125% probes start from Create owner', () => {
  const plan = planStacks([
    { id: 'a', scale: 1 },
    { id: 'b', scale: 1.25 },
    { id: 'c', scale: 1 },
    { id: 'd', scale: 1.25 },
  ]);
  expect(plan.map((g) => g.scale)).toEqual([1, 1.25]);
  expect(plan[0].probes.map((p) => p.id)).toEqual(['a', 'c']);
  expect(plan[1].probes.map((p) => p.id)).toEqual(['b', 'd']);
  // Every probe runs exactly once.
  expect(plan.flatMap((g) => g.probes)).toHaveLength(4);
});
