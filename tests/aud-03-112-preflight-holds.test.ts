import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { preflightHolds, laneMayDrain, usageLimitHold } from '../server/preflight-decision';
import { firstPreflightHold } from '../server/turn-scheduler';

// Spec file 03 row 112 (AUD-03-112) and file 01 section 7.2: the ordered pre-flight holds. A lane drains only
// when no hold applies. Usage limit is timed: it holds until the provider reset time and schedules a re-check then.
const clear = {
  conversationActive: false,
  providerHeld: false,
  previewPending: false,
  compacting: false,
  usageLimited: false,
  taskLimitReached: false,
  channelPaused: false,
};

it('usage limit holds while the provider has no remaining quota before its reset time', () => {
  const now = 1000;
  // AUD-01-084: a known reset holds to resetAt plus the 30 s grace (decision logged in task_plan.md).
  expect(usageLimitHold({ remaining: 0, total: 10, reportedAt: 0, resetAt: 5000 }, now)).toEqual({ held: true, resetAt: 35000 });
  expect(usageLimitHold({ remaining: 0, total: 10, reportedAt: 0, resetAt: 1000 }, 40000)).toEqual({ held: false });
  expect(usageLimitHold({ remaining: 1, total: 10, reportedAt: 0, resetAt: 5000 }, now)).toEqual({ held: false });
  expect(usageLimitHold(undefined, now)).toEqual({ held: false });
});

it('task limit, channel paused and usage limit each raise their hold and block the drain', () => {
  expect([...preflightHolds({ ...clear, taskLimitReached: true })]).toEqual(['task-limit']);
  expect([...preflightHolds({ ...clear, channelPaused: true })]).toEqual(['channel']);
  expect([...preflightHolds({ ...clear, usageLimited: true })]).toEqual(['usage-limit']);
  for (const key of ['taskLimitReached', 'channelPaused', 'usageLimited'] as const)
    expect(laneMayDrain(preflightHolds({ ...clear, [key]: true }))).toBe(false);
});

it('holds apply in the documented precedence', () => {
  const held = new Set(['usage-limit', 'active-turn']);
  expect(firstPreflightHold(held)).toBe('active-turn');
});

it('the runtime drain applies these holds and schedules the usage-limit re-check at reset', () => {
  const src = readFileSync('server/runtime.ts', 'utf8');
  expect(src).toContain('usageLimited: usage.held');
  expect(src).toContain('taskLimitReached:');
  expect(src).toContain('channelPaused:');
  expect(src).toMatch(/setTimeout\(\(\) => this\.schedule\(\), usage\.resetAt - Date\.now\(\)\)/);
});
