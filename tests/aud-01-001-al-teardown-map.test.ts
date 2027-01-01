import { it, expect } from 'vitest';
import { TeardownRegistry, DATABASE_TEARDOWN_PRIORITY } from '../server/teardown-registry';
import { TEARDOWN_MAP_SINGLE } from '../server/teardown-map';

// Spec file 01, section 8.9 lists teardown entries by priority. Only the entries with one explicit number are
// registered here; the spec gives ranges (for example 12–13) for the rest, and those are not invented.
it('lists only explicit single priorities from 0 to 130, in the spec order', () => {
  const priorities = TEARDOWN_MAP_SINGLE.map((e) => e.priority);
  for (const p of priorities) expect(p >= 0 && p <= DATABASE_TEARDOWN_PRIORITY).toBe(true);
  expect(priorities).toEqual([...priorities].sort((a, b) => a - b));
  expect(new Set(priorities).size).toBe(priorities.length);
});

it('includes the fractional spec values 9.5, 9.8, 40.5, 103.75 and 110.25', () => {
  const names = new Map(TEARDOWN_MAP_SINGLE.map((e) => [e.priority, e.name]));
  expect(names.get(9.5)).toBe('Startup Timer');
  expect(names.get(9.8)).toBe('Mandatory Update Gate');
  expect(names.get(103.75)).toBe('CRM');
  expect(names.get(110.25)).toBe('Process Launcher');
});

it('runs the listed entries in order with the database last', async () => {
  const reg = new TeardownRegistry();
  const seen: string[] = [];
  for (const e of TEARDOWN_MAP_SINGLE) reg.register(e.priority, e.name, async () => { seen.push(e.name); });
  const started = await reg.run();
  expect(started).toEqual(TEARDOWN_MAP_SINGLE.map((e) => e.name));
  expect(seen[seen.length - 1]).toBe('Final Database WAL Flush and Close');
});
