// Spec file 01, section 8.9 row 2 (AUD-01-055): runs one checkpoint pass under the shared state.
import { WalCheckpointState, CHECKPOINT_CLOSED } from './wal-checkpoint-state';

export type PassOutcome<T> = { status: 'ran'; result: T } | { status: 'busy' } | { status: 'closed' };

export async function runCheckpointPass<T>(state: WalCheckpointState, pass: () => Promise<T>): Promise<PassOutcome<T>> {
  if (!state.begin()) return { status: state.state() === CHECKPOINT_CLOSED ? 'closed' : 'busy' };
  try {
    return { status: 'ran', result: await pass() };
  } finally {
    state.end();
  }
}
