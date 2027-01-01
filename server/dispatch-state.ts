// Spec file 04 (Run Termination States, AUD-04-088-A): outbound dispatch states. A dispatch that was sending when the host
// restarted cannot be known to have arrived, so it becomes uncertain until it is resolved to sent or failed.
export const DISPATCH_STATES = ['pending', 'sending', 'sent', 'failed', 'uncertain'] as const;
export type DispatchState = (typeof DISPATCH_STATES)[number];

const EDGES: Record<DispatchState, readonly DispatchState[]> = {
  pending: ['sending'],
  sending: ['sent', 'failed', 'uncertain'],
  uncertain: ['sent', 'failed'],
  sent: [],
  failed: [],
};

export function canMoveDispatch(from: DispatchState, to: DispatchState): boolean {
  return EDGES[from].includes(to);
}

/** Applied once at startup: an in-flight dispatch is uncertain; every other state is kept. */
export function recoverDispatchOnRestart(state: DispatchState): DispatchState {
  return state === 'sending' ? 'uncertain' : state;
}
