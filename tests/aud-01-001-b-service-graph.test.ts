import { it, expect } from 'vitest';
import { startOrder } from '../server/service-graph';

// Spec file 01, section 8.9 names a Dependency Service Graph without detail. Decision (task_plan.md): the
// coordinator starts each service after the services it depends on. An unknown dependency or a cycle is refused.
it('starts each service after the services it depends on', () => {
  const order = startOrder([
    { name: 'web', dependsOn: ['db', 'auth'] },
    { name: 'auth', dependsOn: ['db'] },
    { name: 'db', dependsOn: [] },
  ]);
  expect(order.indexOf('db')).toBeLessThan(order.indexOf('auth'));
  expect(order.indexOf('auth')).toBeLessThan(order.indexOf('web'));
  expect(order).toHaveLength(3);
});

it('refuses a dependency on an unknown service', () => {
  expect(() => startOrder([{ name: 'web', dependsOn: ['missing'] }])).toThrow(/unknown/i);
});

it('refuses a cycle', () => {
  expect(() =>
    startOrder([
      { name: 'a', dependsOn: ['b'] },
      { name: 'b', dependsOn: ['a'] },
    ]),
  ).toThrow(/cycle/i);
});
