// Spec file 01, section 7.1: the hourly draft sweep. Starts a timer that purges expired drafts. Returns a stop function.
import type { Mailbox } from './mailbox';

export const DRAFT_SWEEP_INTERVAL_MS = 60 * 60 * 1000;

export function startDraftSweeper(box: Mailbox, now: () => number): () => void {
  const timer = setInterval(() => {
    box.sweepDrafts(now());
  }, DRAFT_SWEEP_INTERVAL_MS);
  timer.unref?.();
  return () => clearInterval(timer);
}
