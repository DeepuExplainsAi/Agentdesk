// Spec file 01 row 6 (AUD-01-004-E): the rotating diagnostic log for main-thread stall captures. 256 KiB, one backup.
import { join } from 'node:path';
import { RotatingSampleLog } from './rotating-sample-log';
import type { StallEpisode } from './stall-monitor';

export const STALL_LOG_BYTES = 256 * 1024;

/** One JSON line per capture episode: the index, heartbeat age, resident memory and time. No stacks, no paths. */
export function stallEpisodeLine(episode: StallEpisode, at: number): string {
  return JSON.stringify({
    event: 'stall.capture',
    index: episode.index,
    heartbeatAgeMs: episode.heartbeatAgeMs,
    rssBytes: episode.rssBytes,
    at,
  });
}

/** The diagnostic log in the data folder. Rotates at 256 KiB. */
export function openStallLog(dir: string): RotatingSampleLog {
  return new RotatingSampleLog(join(dir, 'stall-diagnostic.log'), STALL_LOG_BYTES);
}
