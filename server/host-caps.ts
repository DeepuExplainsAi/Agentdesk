// Spec file 03 row 109 (AUD-03-109-A): host-level caps. Host maximum agent count (1 to HOST_AGENT_CAP, default the cap), global
// maximum concurrent turns, per-agent task ceiling and automation hourly quota. Null means no limit. The spec gives no default
// for the last three, so they start unlimited.
import type { Store } from './db';
import { HOST_AGENT_CAP } from './agent-caps';

export type HostCaps = {
  maxAgents: number;
  maxConcurrentTurns: number | null;
  perAgentTaskCeiling: number | null;
  automationHourlyQuota: number | null;
};

const positiveOrNull = (value: unknown) => value === null || (Number.isInteger(value) && (value as number) > 0);

export function loadHostCaps(store: Store): HostCaps {
  const row = store.get<any>('hostCaps', 'caps');
  if (!row) return { maxAgents: HOST_AGENT_CAP, maxConcurrentTurns: null, perAgentTaskCeiling: null, automationHourlyQuota: null };
  return {
    maxAgents: row.maxAgents,
    maxConcurrentTurns: row.maxConcurrentTurns,
    perAgentTaskCeiling: row.perAgentTaskCeiling,
    automationHourlyQuota: row.automationHourlyQuota,
  };
}

export function saveHostCaps(store: Store, caps: HostCaps): void {
  if (!Number.isInteger(caps.maxAgents) || caps.maxAgents < 1 || caps.maxAgents > HOST_AGENT_CAP)
    throw new Error(`Host maximum agent count must be 1 to ${HOST_AGENT_CAP}`);
  if (!positiveOrNull(caps.maxConcurrentTurns)) throw new Error('Global maximum concurrent turns must be null or a positive integer');
  if (!positiveOrNull(caps.perAgentTaskCeiling)) throw new Error('Per-agent task ceiling must be null or a positive integer');
  if (!positiveOrNull(caps.automationHourlyQuota)) throw new Error('Automation hourly quota must be null or a positive integer');
  store.put('hostCaps', { id: 'caps', ...caps });
}
