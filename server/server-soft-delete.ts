// Spec file 00 (AUD-00-051-A): default local server soft deletion. A deleted default server stays recoverable for 30 days.
// Inside that window the fullscreen gate offers Restore Server (which restarts; the restart path is open) and Move to
// System Trash Permanently (the OS trash move is live). After the window the gate is gone. Pure.
export const SOFT_DELETE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export function softDeleteGate(input: { deletedAt: number; now: number }): {
  state: 'recoverable' | 'expired';
  actions: string[];
} {
  if (input.now - input.deletedAt < SOFT_DELETE_WINDOW_MS)
    return { state: 'recoverable', actions: ['Restore Server', 'Move to System Trash Permanently'] };
  return { state: 'expired', actions: [] };
}
