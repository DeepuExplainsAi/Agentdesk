// Spec file 00 row (AUD-00-038-A): the tray badge, tooltip and menu model. Pure; the desktop shell turns it into native items.
// Badge: remote control outranks active, active outranks idle. Up to 10 computer-use agents get an individual Stop item;
// the rest go under "More Agents". The tooltip wording is this build's choice.
export const TRAY_COMPUTER_USE_INLINE = 10;

export type TrayBadge = 'remote' | 'active' | 'idle';

export type TrayItem =
  | { kind: 'remote-user'; name: string }
  | { kind: 'stop-all-remote' }
  | { kind: 'stop-agent'; agentId: string }
  | { kind: 'more-agents'; children: { kind: 'stop-agent'; agentId: string }[] }
  | { kind: 'stop-all-computer-use' }
  | { kind: 'fixed'; id: 'toggle-main' | 'ask-screen' | 'settings' | 'check-updates' | 'quit' };

const BADGE_LABEL: Record<TrayBadge, string> = { remote: 'Remote control', active: 'Active', idle: 'Idle' };

export function buildTrayModel(input: {
  remoteUsers: string[];
  computerUseAgents: string[];
  activeTurns: number;
}): { badge: TrayBadge; tooltip: string; items: TrayItem[] } {
  const badge: TrayBadge = input.remoteUsers.length > 0 ? 'remote' : input.activeTurns > 0 ? 'active' : 'idle';
  const items: TrayItem[] = [];
  for (const name of input.remoteUsers) items.push({ kind: 'remote-user', name });
  if (input.remoteUsers.length > 0) items.push({ kind: 'stop-all-remote' });
  const inline = input.computerUseAgents.slice(0, TRAY_COMPUTER_USE_INLINE);
  const overflow = input.computerUseAgents.slice(TRAY_COMPUTER_USE_INLINE);
  for (const agentId of inline) items.push({ kind: 'stop-agent', agentId });
  if (overflow.length > 0)
    items.push({ kind: 'more-agents', children: overflow.map((agentId) => ({ kind: 'stop-agent' as const, agentId })) });
  if (input.computerUseAgents.length > 0) items.push({ kind: 'stop-all-computer-use' });
  items.push(
    { kind: 'fixed', id: 'toggle-main' },
    { kind: 'fixed', id: 'ask-screen' },
    { kind: 'fixed', id: 'settings' },
    { kind: 'fixed', id: 'check-updates' },
    { kind: 'fixed', id: 'quit' },
  );
  return { badge, tooltip: `AgentDesk: ${BADGE_LABEL[badge]}`, items };
}
