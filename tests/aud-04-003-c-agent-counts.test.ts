import { it, expect } from 'vitest';
import { AGENT_COUNT_CAPS, standardListAllows, skillsAllowed, memoryCountAllowed, sharedTablesAllowed, tableNameOk } from '../server/agent-count-caps';

// AUD-04-003-C: agent count caps. A standard interface list shows at most 100 agents. An agent holds at most 256 skills
// (delta correction for 0.96.7; the row's 32 is superseded). Memories: 64 per agent and 32 per channel or bridge. Shared
// tables: 64, each name up to 64 characters.
it('names the agent count caps', () => {
  expect(AGENT_COUNT_CAPS).toEqual({
    standardList: 100,
    skillsPerAgent: 256,
    memoriesPerAgent: 64,
    memoriesPerChannel: 32,
    sharedTables: 64,
    tableNameMax: 64,
  });
});

it('allows 100 agents in a standard list and no more', () => {
  expect(standardListAllows(100)).toBe(true);
  expect(standardListAllows(101)).toBe(false);
});

it('allows 256 skills per agent and no more', () => {
  expect(skillsAllowed(256)).toBe(true);
  expect(skillsAllowed(257)).toBe(false);
});

it('allows 64 memories per agent and 32 per channel or bridge', () => {
  expect(memoryCountAllowed(64, 'agent')).toBe(true);
  expect(memoryCountAllowed(65, 'agent')).toBe(false);
  expect(memoryCountAllowed(32, 'channel')).toBe(true);
  expect(memoryCountAllowed(33, 'channel')).toBe(false);
});

it('allows 64 shared tables with names up to 64 characters', () => {
  expect(sharedTablesAllowed(64)).toBe(true);
  expect(sharedTablesAllowed(65)).toBe(false);
  expect(tableNameOk('a'.repeat(64))).toBe(true);
  expect(tableNameOk('a'.repeat(65))).toBe(false);
});
