import { it, expect } from 'vitest';
import { filterUsage, usageGroups, usageCsv } from '../shared/usage';
import type { Delivery } from '../shared/types';
const rows = [
  {
    id: 'd1',
    agentId: 'a',
    provider: 'p',
    model: '=unsafe',
    status: 'complete',
    createdAt: Date.parse('2026-12-02T12:00:00Z'),
    usage: { promptTokens: 3, completionTokens: 4, cost: 0 },
  },
  {
    id: 'd2',
    agentId: 'b',
    provider: 'q',
    status: 'error',
    createdAt: Date.parse('2026-12-03T01:00:00Z'),
  },
] as Delivery[];
it('filters usage by exact agent and inclusive UTC dates, retaining zero and unknown as distinct values', () => {
  expect(filterUsage(rows, 'a', '2026-12-02', '2026-12-02')).toEqual([rows[0]]);
  expect(filterUsage(rows, '', '2026-12-03', '2026-12-03')).toEqual([rows[1]]);
  expect(rows[0].usage?.cost).toBe(0);
  expect(rows[1].usage).toBeUndefined();
});
it('does not merge identically named agents and groups recorded provider and day values', () => {
  const agents = [
    { id: 'a', name: 'Same' },
    { id: 'b', name: 'Same' },
  ];
  expect(usageGroups(rows, agents, [], 'Agent')).toHaveLength(2);
  expect(usageGroups(rows, agents, [], 'Provider').map((g) => g.count)).toEqual([1, 0]);
  expect(usageGroups(rows, agents, [], 'Day').map((g) => g.id)).toEqual([
    '2026-12-02',
    '2026-12-03',
  ]);
});
it('exports reported values and empty unknowns without spreadsheet formula execution', () => {
  const csv = usageCsv(rows);
  expect(csv).toContain('"\'=unsafe"');
  expect(csv).toContain('"3","4","0"');
  expect(csv.split('\r\n')).toHaveLength(3);
});
