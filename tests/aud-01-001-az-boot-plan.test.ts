import { it, expect } from 'vitest';
import { BOOT_PLAN, bootOrder } from '../server/boot-plan';
import { startOrder } from '../server/service-graph';

// Spec file 01, row 001 (Coordinator Main Process), startup order: database, settings, IPC servers, main window,
// then session and turn services. The plan is validated with the dependency service graph (AUD-01-001-B).
it('starts database, settings, IPC servers, main window, then session and turn services', () => {
  expect(bootOrder()).toEqual(['database', 'settings', 'ipc', 'window', 'session-turn']);
});

it('refuses a plan that depends on a service the plan does not define', () => {
  expect(() => startOrder([{ name: 'a', dependsOn: ['missing'] }])).toThrow(/unknown/);
});

it('refuses a cyclic plan', () => {
  expect(() =>
    startOrder([
      { name: 'a', dependsOn: ['b'] },
      { name: 'b', dependsOn: ['a'] },
    ]),
  ).toThrow(/cycle/);
});

it('gives every plan entry a dependency that appears before it', () => {
  const order = bootOrder();
  for (const service of BOOT_PLAN)
    for (const dep of service.dependsOn)
      expect(order.indexOf(dep)).toBeLessThan(order.indexOf(service.name));
});
