import { it, expect } from 'vitest';
import { DebuggerLeases } from '../server/debugger-leases';

// Spec file 01 row (AUD-01-015), slice A: each tab runs on a reference-counted debugger lease. Instrumentation attaches on
// the first lease and detaches when the count returns to zero, unless a retained reason (dialog listener, geolocation
// override, capture) still holds it open. A release is idempotent.
const calls: string[] = [];
const hooks = {
  attach: (tab: string) => calls.push(`attach:${tab}`),
  detach: (tab: string) => calls.push(`detach:${tab}`),
};

it('attaches on the first lease only and detaches when the last lease is released', () => {
  calls.length = 0;
  const leases = new DebuggerLeases(hooks);
  const a = leases.acquire('t1');
  const b = leases.acquire('t1');
  expect(calls).toEqual(['attach:t1']);
  a();
  expect(leases.isAttached('t1')).toBe(true);
  b();
  expect(calls).toEqual(['attach:t1', 'detach:t1']);
  expect(leases.isAttached('t1')).toBe(false);
});

it('a second release of the same lease does not change the count', () => {
  calls.length = 0;
  const leases = new DebuggerLeases(hooks);
  const a = leases.acquire('t2');
  const b = leases.acquire('t2');
  a();
  a();
  expect(leases.isAttached('t2')).toBe(true);
  b();
  expect(calls).toEqual(['attach:t2', 'detach:t2']);
});

it('a retained reason keeps the tab attached after the last lease, until the retention ends', () => {
  calls.length = 0;
  const leases = new DebuggerLeases(hooks);
  const lease = leases.acquire('t3');
  const dialog = leases.retain('t3', 'dialog');
  lease();
  expect(leases.isAttached('t3')).toBe(true);
  dialog();
  expect(calls).toEqual(['attach:t3', 'detach:t3']);
});

it('tabs are counted independently', () => {
  calls.length = 0;
  const leases = new DebuggerLeases(hooks);
  const x = leases.acquire('x');
  const y = leases.acquire('y');
  x();
  expect(leases.isAttached('x')).toBe(false);
  expect(leases.isAttached('y')).toBe(true);
  y();
});
