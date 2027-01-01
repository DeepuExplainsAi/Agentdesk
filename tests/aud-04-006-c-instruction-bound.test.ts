import { it, expect } from 'vitest';
import { commandSchemas } from '../shared/contracts';

// Spec file 04 section 6 (AUD-04-006-C): routine instructions up to 100,000 characters. Proof test: the routine.save prompt
// already uses the shared text bound of 100,000 characters, so this test passes on its first run and pins the bound.
const base = {
  name: 'Bound check',
  agentId: 'a1',
  kind: 'daily',
  time: '09:00',
  timezone: 'UTC',
  startAt: 1,
};
const schema = (commandSchemas as any)['routine.save'];

it('accepts routine instructions at 100,000 characters and refuses 100,001', () => {
  expect(schema.safeParse({ ...base, prompt: 'p'.repeat(100000) }).success).toBe(true);
  expect(schema.safeParse({ ...base, prompt: 'p'.repeat(100001) }).success).toBe(false);
});
