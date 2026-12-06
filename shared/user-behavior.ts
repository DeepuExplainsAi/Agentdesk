export const defaultShortcuts: Record<string, string> = {
  search: 'Mod+K',
  settings: 'Mod+,',
  agents: 'Mod+Alt+A',
  workflows: 'Mod+Alt+W',
  threads: 'Mod+Alt+T',
  usage: 'Mod+Alt+U',
  schedule: 'Mod+Alt+S',
  library: 'Mod+Alt+L',
  stop: 'Mod+Shift+X',
};
export function keyChord(
  e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>,
) {
  if (['Control', 'Meta', 'Alt', 'Shift'].includes(e.key)) return '';
  return [
    e.ctrlKey || e.metaKey ? 'Mod' : '',
    e.altKey ? 'Alt' : '',
    e.shiftKey ? 'Shift' : '',
    e.key.length === 1 ? e.key.toUpperCase() : e.key,
  ]
    .filter(Boolean)
    .join('+');
}
export function shortcutErrors(input: Record<string, string>) {
  const seen = new Set<string>();
  for (const value of Object.values(input)) {
    if (!/^(Mod\+|Alt\+)(Alt\+)?(Shift\+)?([A-Z0-9,./]|F\d{1,2})$/.test(value))
      return 'Use a modifier and a supported key';
    if (
      [
        'Mod+R',
        'Mod+L',
        'Mod+T',
        'Mod+W',
        'Mod+N',
        'Mod+Shift+A',
        'Mod+B',
        'Mod+F',
        'Mod+Shift+O',
        'Mod+Z',
        'Mod+Shift+Z',
      ].includes(value)
    )
      return 'Reserved browser or editor shortcut';
    if (seen.has(value)) return 'Shortcut conflict';
    seen.add(value);
  }
  return '';
}
export function notificationAllowed(
  config: any,
  event: { agentId: string; conversationId: string; status: string },
  hour = new Date().getHours(),
) {
  if (!config) return true;
  const { quietStart: a, quietEnd: b } = config;
  if (
    a !== undefined &&
    b !== undefined &&
    a !== b &&
    (a < b ? hour >= a && hour < b : hour >= a || hour < b)
  )
    return false;
  const rules = (config.rules || []).filter(
    (r: any) =>
      r.event === event.status &&
      (!r.agentId || r.agentId === event.agentId) &&
      (!r.channelId || r.channelId === event.conversationId),
  );
  return rules.length ? rules.at(-1).enabled : true;
}

/** Legacy per-agent mute remains authoritative; overrides do not mutate server policy. */
export function deliveryNotificationAllowed(
  agent: { muted?: boolean; notificationLevel?: string } | undefined,
  workspace: unknown,
  status: string,
) {
  if (agent?.muted) return false;
  const level =
    !agent?.notificationLevel || agent.notificationLevel === 'inherit'
      ? workspace || 'all'
      : agent.notificationLevel;
  return level === 'all' || (level === 'needs-me' && status === 'error');
}
