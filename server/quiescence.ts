// AUD-01-017-A: settle verification thresholds and verdict. Pure: the browser engine samples the page every pollMs.
// Interpretation recorded in the task plan: a request in flight for longer than networkBusyMs is long-running and
// does not hold the settle; requests shorter than that do.
export const QUIESCENCE = {
  frameGuardMs: 1_500,
  domQuietMs: 150,
  domMaxMs: 30_000,
  networkQuietMs: 100,
  networkBusyMs: 800,
  pollMs: 25,
  loadTimeoutMs: 30_000,
  settleWindowMs: 5_000,
  postRedirectMs: 5_000,
  redirectReads: 2,
} as const;

export type SettleVerdict = 'settled' | 'waiting' | 'timeout';

export function settleVerdict(input: {
  now: number;
  startedAt: number;
  frameAt: number | undefined;
  lastDomMutationAt: number;
  inFlight: { startedAt: number }[];
  lastRequestEndAt: number;
}): SettleVerdict {
  const elapsed = input.now - input.startedAt;
  if (elapsed >= QUIESCENCE.domMaxMs) return 'timeout';
  // Frame guard: a repaint is awaited for up to frameGuardMs, then the settle proceeds without one.
  const frameOk = input.frameAt !== undefined || elapsed >= QUIESCENCE.frameGuardMs;
  const domQuiet = input.now - input.lastDomMutationAt >= QUIESCENCE.domQuietMs;
  const shortRequestHolds = input.inFlight.some((r) => input.now - r.startedAt < QUIESCENCE.networkBusyMs);
  const networkQuiet =
    !shortRequestHolds && input.now - input.lastRequestEndAt >= QUIESCENCE.networkQuietMs;
  return frameOk && domQuiet && networkQuiet ? 'settled' : 'waiting';
}
