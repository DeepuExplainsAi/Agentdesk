import { it, expect } from 'vitest';
import { TEARDOWN_MAP_SINGLE } from '../server/teardown-map';

// Spec file 01, section 8.9: entries that the spec gives one explicit priority number each.
// Entries named inside a range (for example 12–13 or 85.5–89) stay out until the spec gives a number per entry.
it('registers the single-number entries Stall Stack Worker (8.5), Plugin Catalog (56) and Local Server Children (57)', () => {
  const names = new Map(TEARDOWN_MAP_SINGLE.map((e) => [e.priority, e.name]));
  expect(names.get(8.5)).toBe('Stall Stack Worker');
  expect(names.get(56)).toBe('Plugin Catalog');
  expect(names.get(57)).toBe('Local Server Children');
});

it('keeps the numbered entries in ascending priority order with the database last', () => {
  const priorities = TEARDOWN_MAP_SINGLE.map((e) => e.priority);
  expect(priorities).toEqual([...priorities].sort((a, b) => a - b));
  expect(TEARDOWN_MAP_SINGLE[TEARDOWN_MAP_SINGLE.length - 1].priority).toBe(130);
});
