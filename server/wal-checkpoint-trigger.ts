// Spec file 01, section 8.9 row 2 (AUD-01-055): when a passive checkpoint is due. Pure.
export const CHECKPOINT_TXN_COUNT = 64;
export const CHECKPOINT_MIN_GAP_MS = 1000;
export const CHECKPOINT_FRAME_COUNT = 2000;
export const CHECKPOINT_PAGE_FAILSAFE = 8000;

export type CheckpointInputs = {
  transactions: number;
  frames: number;
  pages: number;
  msSinceLast: number;
};

/**
 * Due when the gap has passed and either 64 transactions or 2,000 WAL frames have accumulated.
 * The 8,000-page failsafe is due at once, without waiting for the gap (decision recorded in task_plan.md).
 */
export function checkpointDue(input: CheckpointInputs): boolean {
  if (input.pages >= CHECKPOINT_PAGE_FAILSAFE) return true;
  if (input.msSinceLast < CHECKPOINT_MIN_GAP_MS) return false;
  return input.transactions >= CHECKPOINT_TXN_COUNT || input.frames >= CHECKPOINT_FRAME_COUNT;
}
