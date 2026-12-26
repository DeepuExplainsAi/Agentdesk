import { it, expect } from 'vitest';
import { TeardownRegistry, TEARDOWN_STEP_TIMEOUT_MS, TEARDOWN_ABANDONED_WAIT_MS, DATABASE_TEARDOWN_PRIORITY } from '../server/teardown-registry';

// Spec file 01, section 8.9: priority-sorted sequential teardown, 0 to 130 ascending. Each step is capped at
// 10,000 ms; an overdue step moves to an abandoned tracker. The database step (priority 130) waits up to 5,000 ms
// more for abandoned cleanups before it closes. Tests inject short timeouts; the defaults are checked separately.
it('uses the spec defaults', () => {
  expect(TEARDOWN_STEP_TIMEOUT_MS).toBe(10000);
  expect(TEARDOWN_ABANDONED_WAIT_MS).toBe(5000);
  expect(DATABASE_TEARDOWN_PRIORITY).toBe(130);
});

it('runs steps in strict ascending priority order', async () => {
  const reg = new TeardownRegistry();
  const ran: string[] = [];
  reg.register(50, 'c', async () => void ran.push('c'));
  reg.register(10, 'b', async () => void ran.push('b'));
  reg.register(130, 'database', async () => void ran.push('database'));
  reg.register(0, 'a', async () => void ran.push('a'));
  const order = await reg.run();
  expect(order).toEqual(['a', 'b', 'c', 'database']);
  expect(ran).toEqual(['a', 'b', 'c', 'database']);
});

it('refuses a priority outside 0 to 130 or not a finite number', () => {
  const reg = new TeardownRegistry();
  expect(() => reg.register(-1, 'x', async () => {})).toThrow(/priority/i);
  expect(() => reg.register(131, 'x', async () => {})).toThrow(/priority/i);
  expect(() => reg.register(Number.NaN, 'x', async () => {})).toThrow(/priority/i);
});

it('accepts the fractional priorities the spec lists (9.8, 40.5, 110.25)', () => {
  const reg = new TeardownRegistry();
  expect(() => reg.register(9.8, 'update gate', async () => {})).not.toThrow();
  expect(() => reg.register(40.5, 'pip', async () => {})).not.toThrow();
  expect(() => reg.register(110.25, 'launcher', async () => {})).not.toThrow();
});

it('runs fractional priorities between their whole neighbours in order', async () => {
  const reg = new TeardownRegistry();
  const ran: string[] = [];
  reg.register(40, 'embedded', async () => void ran.push('40'));
  reg.register(40.5, 'pip', async () => void ran.push('40.5'));
  reg.register(41, 'auth', async () => void ran.push('41'));
  await reg.run();
  expect(ran).toEqual(['40', '40.5', '41']);
});

it('abandons an overdue step and still runs later steps', async () => {
  const reg = new TeardownRegistry({ stepTimeoutMs: 20, abandonedWaitMs: 5 });
  const ran: string[] = [];
  reg.register(1, 'slow', () => new Promise<void>((r) => setTimeout(() => (ran.push('slow'), r()), 200)));
  reg.register(2, 'fast', async () => void ran.push('fast'));
  await reg.run();
  expect(ran).toEqual(['fast']);
  expect(reg.abandonedCount).toBe(1);
});

it('the database step waits for abandoned cleanups before it runs', async () => {
  const reg = new TeardownRegistry({ stepTimeoutMs: 10, abandonedWaitMs: 500 });
  const events: string[] = [];
  reg.register(5, 'slow', () => new Promise<void>((r) => setTimeout(() => (events.push('slow-done'), r()), 60)));
  reg.register(130, 'database', async () => void events.push('database'));
  await reg.run();
  expect(events).toEqual(['slow-done', 'database']);
});

it('refuses new registrations once teardown has started', async () => {
  const reg = new TeardownRegistry();
  await reg.run();
  expect(() => reg.register(1, 'late', async () => {})).toThrow(/locked/i);
});
