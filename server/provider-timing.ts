// Spec file 00 row 255 (AUD-00-255): provider turn stall deadline and idle process interval.
// Recorded values: 300 seconds for a turn stall, 600 seconds for idle. Both are read from config
// (AGENTDESK_PROVIDER_STALL_SECONDS and AGENTDESK_PROVIDER_IDLE_SECONDS, in whole seconds).
export const PROVIDER_TURN_STALL_MS = 300_000;
export const PROVIDER_IDLE_INTERVAL_MS = 600_000;

function seconds(raw: string | undefined, fallbackMs: number, name: string): number {
  if (raw === undefined || raw.trim() === '') return fallbackMs;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${name} must be a positive whole number of seconds`);
  return value * 1000;
}

export function providerTiming(env: NodeJS.ProcessEnv = process.env): { stallMs: number; idleMs: number } {
  return {
    stallMs: seconds(env.AGENTDESK_PROVIDER_STALL_SECONDS, PROVIDER_TURN_STALL_MS, 'AGENTDESK_PROVIDER_STALL_SECONDS'),
    idleMs: seconds(env.AGENTDESK_PROVIDER_IDLE_SECONDS, PROVIDER_IDLE_INTERVAL_MS, 'AGENTDESK_PROVIDER_IDLE_SECONDS'),
  };
}
