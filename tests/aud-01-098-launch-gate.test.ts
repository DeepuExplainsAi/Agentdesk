import { it, expect } from 'vitest';
import { LaunchGate, LaunchBreaker, LAUNCH_LIMITS } from '../server/launch-gate';

// Spec file 01 row 98 (AUD-01-098): cold provider launches are serialized through a 2-permit semaphore; three crashes
// before 120 seconds of healthy uptime trip launch protection.
it('the limits match the spec', () => {
  expect(LAUNCH_LIMITS).toEqual({ permits: 2, crashesToTrip: 3, healthyUptimeMs: 120000 });
});

it('a third cold launch waits until a permit is released, in arrival order', async () => {
  const gate = new LaunchGate(2);
  const first = await gate.acquire();
  const second = await gate.acquire();
  const order: string[] = [];
  const third = gate.acquire().then((release) => {
    order.push('third');
    return release;
  });
  const fourth = gate.acquire().then((release) => {
    order.push('fourth');
    return release;
  });
  await Promise.resolve();
  expect(order).toEqual([]);
  first();
  const releaseThird = await third;
  expect(order).toEqual(['third']);
  releaseThird();
  (await fourth)();
  second();
  expect(order).toEqual(['third', 'fourth']);
});

it('three crashes before 120 seconds of uptime trip the breaker; a long-lived run does not count', () => {
  const b = new LaunchBreaker();
  b.crashed(0, 10000);
  b.crashed(20000, 40000);
  expect(b.tripped()).toBe(false);
  b.crashed(50000, 60000);
  expect(b.tripped()).toBe(true);
  const c = new LaunchBreaker();
  c.crashed(0, 10000);
  c.crashed(20000, 40000);
  c.crashed(50000, 50000 + 120000);
  expect(c.tripped()).toBe(false);
});

it('a healthy run resets the crash count', () => {
  const b = new LaunchBreaker();
  b.crashed(0, 10000);
  b.crashed(20000, 40000);
  b.healthy();
  b.crashed(50000, 60000);
  expect(b.tripped()).toBe(false);
});
