// 0.96.7 delta (DLT-FEAT-10): overlapping trigger rules. Pure decision function.
// skip (default): drop a trigger while a run is active. queue: one run at a time, the rest wait.
// parallel: run up to the limit (2 to 10, default 3); runs beyond the limit wait in the queue.
export const DEFAULT_CONCURRENCY_LIMIT = 3;
export type OverlapMode = 'skip' | 'queue' | 'parallel';

export function validateConcurrencyLimit(limit: number) {
  return Number.isInteger(limit) && limit >= 2 && limit <= 10;
}

export function triggerDecision(input: { mode: OverlapMode; active: number; limit: number }) {
  if (input.mode === 'skip') return input.active === 0 ? 'start' : 'skip';
  if (input.mode === 'queue') return input.active === 0 ? 'start' : 'queue';
  return input.active < input.limit ? 'start' : 'queue';
}
