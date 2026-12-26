// Spec file 01, section 8.9: idle-restart barrier model. Pure.
export const IDLE_RESTART_BARRIERS = [
  'active-agent-turn',
  'queued-message-delivery',
  'background-drain-task',
  'scheduled-routine-run',
  'channel-collaboration-task',
  'provider-cli-subprocess',
  'remote-desktop-control-session',
  'live-embedded-browser-view',
  'webrtc-file-transfer',
  'agent-browser-automation',
  'concurrent-update-operation',
  'startup-initialization',
  'open-interactive-question',
  'generic-background-lock',
] as const;
export type Barrier = (typeof IDLE_RESTART_BARRIERS)[number];

export const IDLE_POLL_MS = 5000;
export const HOSTED_DEFERRAL_MS = 24 * 60 * 60 * 1000;
export const MAX_JITTER_MS = 30 * 60 * 1000;

export function openBarriers(active: ReadonlySet<string>): Barrier[] {
  return IDLE_RESTART_BARRIERS.filter((b) => active.has(b));
}

export function restartDecision(input: {
  open: readonly string[];
  hosted: boolean;
  deferredMs: number;
  jitterMs: number;
}): 'wait' | 'restart' | 'forced-restart' {
  if (!Number.isFinite(input.jitterMs) || input.jitterMs < 0 || input.jitterMs > MAX_JITTER_MS)
    throw new Error('Restart jitter must be from 0 to 30 minutes');
  if (input.open.length === 0) return 'restart';
  if (input.hosted && input.deferredMs >= HOSTED_DEFERRAL_MS + input.jitterMs) return 'forced-restart';
  return 'wait';
}
