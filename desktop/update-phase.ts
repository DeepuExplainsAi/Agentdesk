// Spec file 03 row 271 (AUD-03-127-A): update service phases Checking, Downloading, Downloaded, Installing and Idle.
// The spec names the phases; the transitions follow the update flow, and cancellation returns to Idle (spec file 04).
export const UPDATE_PHASES = ['idle', 'checking', 'downloading', 'downloaded', 'installing'] as const;
export type UpdatePhase = (typeof UPDATE_PHASES)[number];

const TRANSITIONS: Record<string, Partial<Record<string, UpdatePhase>>> = {
  idle: { check: 'checking' },
  checking: { 'update-found': 'downloading', 'no-update': 'idle', cancel: 'idle' },
  downloading: { 'download-complete': 'downloaded', cancel: 'idle' },
  downloaded: { install: 'installing', cancel: 'idle' },
  installing: { 'install-finished': 'idle' },
};

export function nextUpdatePhase(phase: UpdatePhase, event: string): UpdatePhase {
  const to = TRANSITIONS[phase]?.[event];
  if (!to) throw new Error(`Invalid update phase transition: ${phase} on ${event}`);
  return to;
}
