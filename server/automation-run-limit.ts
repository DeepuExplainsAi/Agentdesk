// Spec file 03 row 196 (AUD-03-103-B): automated HTTP server hourly run limit, per agent. A sliding one-hour window counts each
// agent's runs; a run is refused once the window holds the cap. The cap is a required input: the spec names the setting but
// not its value.
const HOUR_MS = 3_600_000;

export class HourlyRunLimiter {
  private runs = new Map<string, number[]>();
  readonly maxRunsPerHour: number;

  constructor(options: { maxRunsPerHour: number }) {
    if (!Number.isInteger(options.maxRunsPerHour) || options.maxRunsPerHour < 1)
      throw new Error('Hourly run cap must be a positive integer');
    this.maxRunsPerHour = options.maxRunsPerHour;
  }

  private recent(agentId: string, nowMs: number): number[] {
    const kept = (this.runs.get(agentId) ?? []).filter((at) => nowMs - at < HOUR_MS);
    this.runs.set(agentId, kept);
    return kept;
  }

  tryRun(agentId: string, nowMs: number): boolean {
    const kept = this.recent(agentId, nowMs);
    if (kept.length >= this.maxRunsPerHour) return false;
    kept.push(nowMs);
    return true;
  }

  remaining(agentId: string, nowMs: number): number {
    return this.maxRunsPerHour - this.recent(agentId, nowMs).length;
  }
}
