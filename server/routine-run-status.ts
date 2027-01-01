// Spec file 03 row 256 (AUD-03-117-A): the routine run status machine. Every trigger enqueues a run as Queued. A run advances to
// Running, pauses at Needs Attention on a human confirmation card, and finishes as Succeeded, Failed, Interrupted or Cancelled.
// Channel routine runs use the same transitions without Interrupted.
export const RUN_STATES = ['queued', 'running', 'needs_attention', 'succeeded', 'failed', 'interrupted', 'cancelled'] as const;
export type RunState = (typeof RUN_STATES)[number];
export const CHANNEL_RUN_STATES: readonly RunState[] = RUN_STATES.filter((s) => s !== 'interrupted');
export type RunKind = 'agent' | 'channel';
export type TriggerKind = 'scheduled' | 'manual' | 'webhook' | 'script';

const AGENT_EDGES: Record<RunState, readonly RunState[]> = {
  queued: ['running', 'cancelled'],
  running: ['needs_attention', 'succeeded', 'failed', 'interrupted', 'cancelled'],
  needs_attention: ['running', 'interrupted', 'cancelled'],
  succeeded: [],
  failed: [],
  interrupted: [],
  cancelled: [],
};

/** Channel runs are the agent machine with Interrupted removed everywhere. */
function edgesFor(kind: RunKind, from: RunState): readonly RunState[] {
  const edges = AGENT_EDGES[from];
  return kind === 'agent' ? edges : edges.filter((to) => to !== 'interrupted');
}

export function triggerStart(_kind: TriggerKind): RunState {
  return 'queued';
}

export function canTransition(from: RunState, to: RunState, kind: RunKind): boolean {
  return edgesFor(kind, from).includes(to);
}

export function assertTransition(from: RunState, to: RunState, kind: RunKind): void {
  if (!canTransition(from, to, kind)) throw new Error(`A ${kind} run cannot move from ${from} to ${to}`);
}

const DELIVERY_RUN_STATE: Record<string, RunState> = {
  queued: 'queued',
  running: 'running',
  working: 'running',
  streaming: 'running',
  complete: 'succeeded',
  error: 'failed',
  stopped: 'cancelled',
  cancelled: 'cancelled',
};

/** AUD-03-117-B: the run state that follows a delivery state, or null when the delivery state has no run meaning. */
export function runStateForDelivery(deliveryState: string): RunState | null {
  return DELIVERY_RUN_STATE[deliveryState] ?? null;
}

/** AUD-03-117-C: the state a run reaches when its delivery reports `to`; a queued run passes through running first. */
export function advanceRunState(from: RunState, to: RunState, kind: RunKind = 'agent'): RunState | null {
  if (canTransition(from, to, kind)) return to;
  if (from === 'queued' && canTransition('queued', 'running', kind) && canTransition('running', to, kind)) return to;
  return null;
}

// AUD-03-117-D: a run that was running when the app stopped cannot finish. Channel runs have no Interrupted
// state, so they fail. Queued, needs-attention and finished runs keep their state.
export function stateAfterRestart(state: RunState, kind: RunKind): RunState {
  if (state !== 'running') return state;
  return kind === 'agent' ? 'interrupted' : 'failed';
}
