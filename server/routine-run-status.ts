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
