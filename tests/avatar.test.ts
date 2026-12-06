import { expect, it } from 'vitest';
import { avatarSilhouettes, avatarSeed } from '../src/assets/avatar-shapes';
import { commandSchemas } from '../shared/contracts';
it('provides twelve distinct original procedural silhouettes and validates their IDs', () => {
  expect(avatarSilhouettes).toHaveLength(12);
  expect(new Set(avatarSilhouettes).size).toBe(12);
  for (let shape = 0; shape < 12; shape++)
    expect(commandSchemas['agent.create'].parse({ name: 'Original', shape }).shape).toBe(shape);
  expect(() => commandSchemas['agent.create'].parse({ name: 'Invalid', shape: 12 })).toThrow();
});

it('keeps identity hashing stable and validates editable finishes and eye overrides', () => {
  expect(avatarSeed('identity-one')).toEqual(avatarSeed('identity-one'));
  expect(avatarSeed('identity-one')).not.toEqual(avatarSeed('identity-two'));
  for (const avatarStyle of ['enamel', 'outline', 'soft'])
    for (const avatarEyes of [null, 0, 1, 2]) {
      const parsed = commandSchemas['agent.create'].parse({
        name: 'Identity',
        avatarStyle,
        avatarEyes,
      });
      expect(parsed.avatarStyle).toBe(avatarStyle);
      expect(parsed.avatarEyes).toBe(avatarEyes);
    }
  expect(() => commandSchemas['agent.update'].parse({ id: 'identity', avatarEyes: 3 })).toThrow();
});
