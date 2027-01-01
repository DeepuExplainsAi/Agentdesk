// Spec file 00, row 255: provider stall and idle decisions. Pure: callers supply the clock and the deadline.

function positive(value: number, name: string) {
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive number`);
}

/** True when no progress event arrived within the deadline (strictly after the deadline). */
export function isStalled(input: { lastProgressAt: number; now: number; deadlineMs: number }): boolean {
  positive(input.deadlineMs, 'Stall deadline');
  return input.now - input.lastProgressAt > input.deadlineMs;
}

/** True when an idle, not-busy process has been unused for longer than the interval. */
export function isIdleReclaimable(input: {
  lastUsedAt: number;
  now: number;
  idleMs: number;
  busy: boolean;
}): boolean {
  positive(input.idleMs, 'Idle interval');
  return !input.busy && input.now - input.lastUsedAt > input.idleMs;
}
