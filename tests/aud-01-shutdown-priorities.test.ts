import { it, expect } from 'vitest';
import { registerShutdownSteps, type ShutdownParts } from '../server/shutdown-steps';
import { TEARDOWN_MAP_SINGLE } from '../server/teardown-map';

// Spec file 01 section 8.9 (AUD-01-117): each shutdown step runs at the priority the teardown map gives its name.
// Proof test: the clause already holds in server/shutdown-steps.ts, so this passes on first run (not red first).
it('every registered shutdown step uses the priority of its name in the teardown map', () => {
  const registered: { priority: number; name: string }[] = [];
  const reg = { register: (priority: number, name: string) => void registered.push({ priority, name }) } as any;
  const fn = async () => {};
  const parts = new Proxy({}, { get: () => fn }) as ShutdownParts;
  registerShutdownSteps(reg, parts);
  expect(registered.length).toBeGreaterThan(0);
  const mismatches = registered.filter((step) => {
    const entry = TEARDOWN_MAP_SINGLE.find((m) => m.name === step.name);
    return entry !== undefined && entry.priority !== step.priority;
  });
  expect(mismatches).toEqual([]);
});
