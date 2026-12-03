import { expect, it } from 'vitest';
import { avatarSilhouettes } from '../src/assets/avatar-shapes';
import { commandSchemas } from '../shared/contracts';
it('provides twelve distinct original procedural silhouettes and validates their IDs', () => {
  expect(avatarSilhouettes).toHaveLength(12);
  expect(new Set(avatarSilhouettes).size).toBe(12);
  for (let shape = 0; shape < 12; shape++)
    expect(commandSchemas['agent.create'].parse({ name: 'Original', shape }).shape).toBe(shape);
  expect(() => commandSchemas['agent.create'].parse({ name: 'Invalid', shape: 12 })).toThrow();
});
