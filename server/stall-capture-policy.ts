// Spec file 01 section 5, worker 6 (AUD-01-004-B): main-thread stall and memory capture policy. Pure.
// Heartbeat polled every 250 ms by the caller. Capture when the heartbeat stalls for at least 3,000 ms with RSS of at
// least 1.5 GiB, or when RSS is above 3.0 GiB. Captures are at least 10 minutes apart and at most 3 episodes.
const GIB = 1024 * 1024 * 1024;

export const STALL_CAPTURE = {
  pollMs: 250,
  stallMs: 3000,
  stallRssBytes: 1.5 * GIB,
  runawayRssBytes: 3.0 * GIB,
  cooldownMs: 600000,
  maxEpisodes: 3,
} as const;

export type StallState = { episodes: number; lastCaptureAt: number | null };

export type StallLimits = {
  stallMs: number;
  stallRssBytes: number;
  runawayRssBytes: number;
  cooldownMs: number;
  maxEpisodes: number;
};

export function initialStallState(): StallState {
  return { episodes: 0, lastCaptureAt: null };
}

export function decideStallCapture(
  state: StallState,
  input: { heartbeatAgeMs: number; rssBytes: number; now: number },
  limits: StallLimits = STALL_CAPTURE,
): { capture: boolean; state: StallState } {
  const stalled = input.heartbeatAgeMs >= limits.stallMs && input.rssBytes >= limits.stallRssBytes;
  const runaway = input.rssBytes > limits.runawayRssBytes;
  if (!stalled && !runaway) return { capture: false, state };
  if (state.episodes >= limits.maxEpisodes) return { capture: false, state };
  if (state.lastCaptureAt !== null && input.now - state.lastCaptureAt < limits.cooldownMs)
    return { capture: false, state };
  return { capture: true, state: { episodes: state.episodes + 1, lastCaptureAt: input.now } };
}
