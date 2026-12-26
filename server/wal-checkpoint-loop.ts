// Spec file 01, section 8.9 row 2 (AUD-01-055): counts transactions and WAL frames, runs a pass when the trigger says
// so, and stops through the shared state. Time and the pass are injected.
import { WalCheckpointState } from './wal-checkpoint-state';
import { checkpointDue } from './wal-checkpoint-trigger';
import { runCheckpointPass } from './wal-checkpoint-pass';

export type CheckpointLoopOptions<T> = {
  now: () => number;
  runPass: () => Promise<T>;
  pages?: () => number;
  /** The WAL frame count from the database file. When set, it replaces the counted frames. */
  frames?: () => number;
};

export function createCheckpointLoop<T>(options: CheckpointLoopOptions<T>) {
  const state = new WalCheckpointState();
  let transactions = 0;
  let frames = 0;
  let lastPassAt = options.now();

  return {
    noteTransaction() {
      transactions += 1;
    },
    noteFrames(count: number) {
      frames += count;
    },
    /** One trigger check. Runs a pass when due, and resets the counters after a pass that ran. */
    async tick() {
      const now = options.now();
      const due = checkpointDue({
        transactions,
        frames: options.frames ? options.frames() : frames,
        pages: options.pages?.() ?? 0,
        msSinceLast: now - lastPassAt,
      });
      if (!due) return 'idle' as const;
      const outcome = await runCheckpointPass(state, options.runPass);
      if (outcome.status === 'ran') {
        transactions = 0;
        frames = 0;
        lastPassAt = now;
      }
      return outcome.status;
    },
    /** Closes the state and waits up to 5,000 ms for a running pass. */
    stop() {
      return state.shutdown();
    },
  };
}
