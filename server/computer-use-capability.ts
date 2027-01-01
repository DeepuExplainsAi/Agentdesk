// Spec file 03 row 124: computer-use capability states, badges and approval promotion. Pure.
export type CapabilityState =
  | 'unsupported'
  | 'permissions-required'
  | 'restart-required'
  | 'starting'
  | 'ready'
  | 'error';

export type CapabilityBadge = 'Ready' | 'Setup Required' | 'Unavailable';

export function capabilityBadge(state: CapabilityState): CapabilityBadge {
  if (state === 'ready') return 'Ready';
  if (state === 'unsupported' || state === 'error') return 'Unavailable';
  return 'Setup Required';
}

/** Both OS Accessibility and Screen Recording approvals promote Permissions Required forward. */
export function promoteOnApprovals(
  state: CapabilityState,
  input: { accessibility: boolean; screenRecording: boolean; restartNeeded: boolean },
): CapabilityState {
  if (state !== 'permissions-required') return state;
  if (!(input.accessibility && input.screenRecording)) return state;
  return input.restartNeeded ? 'restart-required' : 'ready';
}
