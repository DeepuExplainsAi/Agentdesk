// Spec file 00 (AUD-00-011-A): idle-restart blocker tracking. Each of the 14 barriers has a user-facing label; the summary
// lists the open barriers in model order. Labels are this build's wording. Pure.
import { IDLE_RESTART_BARRIERS, type Barrier } from './idle-restart';

export const BARRIER_LABELS: Record<Barrier, string> = {
  'active-agent-turn': 'An agent turn is running',
  'queued-message-delivery': 'A queued message is being delivered',
  'background-drain-task': 'A background drain task is running',
  'scheduled-routine-run': 'A scheduled routine is running',
  'channel-collaboration-task': 'A channel task is running',
  'provider-cli-subprocess': 'A provider process is running',
  'remote-desktop-control-session': 'A remote desktop control session is active',
  'live-embedded-browser-view': 'A live browser view is open',
  'webrtc-file-transfer': 'A peer file transfer is running',
  'agent-browser-automation': 'Browser automation is running',
  'concurrent-update-operation': 'An update operation is in progress',
  'startup-initialization': 'Startup is still initializing',
  'open-interactive-question': 'A question is waiting for an answer',
  'generic-background-lock': 'A background lock is held',
};

export function blockerSummary(open: readonly Barrier[]): { count: number; blocked: boolean; labels: string[] } {
  const set = new Set(open);
  const inOrder = IDLE_RESTART_BARRIERS.filter((b) => set.has(b));
  return { count: inOrder.length, blocked: inOrder.length > 0, labels: inOrder.map((b) => BARRIER_LABELS[b]) };
}
