// Spec file 01, section 6.1 row 3: remote desktop streamer limits. Pure.
export const STREAMER_START_TRIES = 3;
export const STREAMER_READY_PROBE_MS = 5000;
export const STREAMER_SLOTS = 4;
export const STREAMER_STALL_MS = 20000;
export const STREAMER_FIRST_FRAME_MS = 60000;

export function canStartStreamer(state: { tries: number; activeSlots: number }): boolean {
  return state.tries < STREAMER_START_TRIES && state.activeSlots < STREAMER_SLOTS;
}

/** A running stream is stalled once more than 20 s pass since its last frame. */
export function streamerStalled(lastFrameAt: number, now: number): boolean {
  return now - lastFrameAt > STREAMER_STALL_MS;
}

/** No first frame within 60 s of start is a timeout. */
export function firstFrameTimedOut(startedAt: number, firstFrameAt: number | undefined, now: number): boolean {
  return firstFrameAt === undefined && now - startedAt > STREAMER_FIRST_FRAME_MS;
}
