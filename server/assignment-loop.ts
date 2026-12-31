// Spec file 04 row (AUD-04-056), slice A: assignment loop detection and the controls that answer it. Pure.
// A cycle is an agent that appears twice in the handoff chain. The spec gives no hop-depth number, so none is set here.
export type LoopControl = 'continue' | 'reassign' | 'cancel';
export type BranchState = { owner: string; chain: string[]; state: 'running' | 'paused' | 'failed' };

/** The first agent that repeats in the chain, or null when the chain has no cycle. */
export function findHandoffCycle(chain: string[]): string | null {
  const seen = new Set<string>();
  for (const agent of chain) {
    if (seen.has(agent)) return agent;
    seen.add(agent);
  }
  return null;
}

/** A cycle pauses the branch with a loop notice and offers the three controls. */
export function branchOnLoop(chain: string[]): { state: 'running' | 'paused'; notice: string | null; controls: LoopControl[] } {
  if (findHandoffCycle(chain) === null) return { state: 'running', notice: null, controls: [] };
  return { state: 'paused', notice: 'assignment-loop', controls: ['continue', 'reassign', 'cancel'] };
}

export function applyLoopControl(
  branch: BranchState,
  action: { control: LoopControl; to?: string },
): BranchState {
  if (action.control === 'continue') return { owner: branch.owner, chain: [branch.owner], state: 'running' };
  if (action.control === 'cancel') return { ...branch, state: 'failed' };
  if (!action.to || action.to === branch.owner) throw new Error('Reassign needs another channel agent');
  return { owner: action.to, chain: [action.to], state: 'running' };
}
