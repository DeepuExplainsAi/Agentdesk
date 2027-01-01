import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { loadHostCaps, saveHostCaps } from '../server/host-caps';
import { HOST_AGENT_CAP } from '../server/agent-caps';

// Spec file 03 row 109 (AUD-03-109), slice A: the host-level caps in the team and server host settings scope. Host maximum
// agent count (defaults to HOST_AGENT_CAP), global maximum concurrent turns, per-agent task ceiling and automation hourly
// quota. Decision (spec gives no default for the last three): null means no limit.
const fresh = () => new Store(mkdtempSync(join(tmpdir(), 'ad-109a-')));

it('defaults: the agent count is the host cap; the other three caps are unlimited (null)', () => {
  expect(loadHostCaps(fresh())).toEqual({
    maxAgents: HOST_AGENT_CAP,
    maxConcurrentTurns: null,
    perAgentTaskCeiling: null,
    automationHourlyQuota: null,
  });
});

it('the agent count is 1 to the host cap; the turn caps are null or a positive integer', () => {
  const store = fresh();
  expect(() => saveHostCaps(store, { ...loadHostCaps(store), maxAgents: 0 })).toThrow(/agent/i);
  expect(() => saveHostCaps(store, { ...loadHostCaps(store), maxAgents: HOST_AGENT_CAP + 1 })).toThrow(/agent/i);
  expect(() => saveHostCaps(store, { ...loadHostCaps(store), maxConcurrentTurns: 0 })).toThrow(/concurrent/i);
  expect(() => saveHostCaps(store, { ...loadHostCaps(store), perAgentTaskCeiling: 1.5 })).toThrow(/task ceiling/i);
  expect(() => saveHostCaps(store, { ...loadHostCaps(store), automationHourlyQuota: -3 })).toThrow(/hourly/i);
});

it('a saved set of caps is read back in full, and null keeps the cap unlimited', () => {
  const store = fresh();
  saveHostCaps(store, { maxAgents: 40, maxConcurrentTurns: 4, perAgentTaskCeiling: 10, automationHourlyQuota: null });
  expect(loadHostCaps(store)).toEqual({ maxAgents: 40, maxConcurrentTurns: 4, perAgentTaskCeiling: 10, automationHourlyQuota: null });
});
