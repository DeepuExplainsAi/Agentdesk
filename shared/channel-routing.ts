export type RoutingMember = { id: string; name: string; title?: string; instructions?: string };
export type RoutingTask = {
  id: string;
  agentId: string;
  requestId: string;
  status: string;
  createdAt: number;
  order?: number;
};
/** Names are matched on token boundaries, never as substrings of a different member. */
export function mentionedMembers(text: string, members: RoutingMember[]) {
  if (/(?:^|\s)@everyone\b/i.test(text)) return members.map((m) => m.id);
  return members
    .filter((m) => {
      const name = m.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return (
        new RegExp('(?:^|\\s)@' + name + '(?=$|[\\s,:.!?])', 'i').test(text) ||
        new RegExp('^\\s*' + name + '(?=[:,])', 'i').test(text)
      );
    })
    .map((m) => m.id);
}
export function deterministicRoute(input: {
  text: string;
  recipientId?: string;
  replyAgentId?: string;
  members: RoutingMember[];
  tasks: RoutingTask[];
  leadId: string;
}): string[] | undefined {
  const available = new Set(input.members.map((m) => m.id));
  if (input.recipientId) {
    if (!available.has(input.recipientId))
      throw new Error('Recipient is not an available channel member');
    return [input.recipientId];
  }
  const mentioned = mentionedMembers(input.text, input.members);
  if (mentioned.length) return mentioned;
  if (input.replyAgentId && available.has(input.replyAgentId)) return [input.replyAgentId];
  const named = input.members
    .filter((m) =>
      new RegExp(
        '(?:^|[^\\p{L}\\p{N}_])' +
          m.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
          '(?=$|[^\\p{L}\\p{N}_])',
        'iu',
      ).test(input.text),
    )
    .map((m) => m.id);
  if (named.length) return named;
  if (/^\s*(hi|hello|hey|thanks|thank you)[!.\s]*$/i.test(input.text)) return [input.leadId];
  if (/^\s*(?:\?+|huh|help|not sure|unclear)[!.?\s]*$/i.test(input.text)) return [input.leadId];
  const open = input.tasks.filter(
    (t) => ['queued', 'held', 'running'].includes(t.status) && available.has(t.agentId),
  );
  if (open.length === 1) return [open[0].agentId];
  if (available.size === 1) return [...available];
  return undefined;
}
export function parseRoutingAnswer(text: string, memberIds: string[], leadId: string) {
  try {
    const value = JSON.parse(text);
    if (
      !value ||
      Object.keys(value).length !== 1 ||
      !Array.isArray(value.recipients) ||
      !value.recipients.length ||
      value.recipients.length > 20 ||
      new Set(value.recipients).size !== value.recipients.length ||
      value.recipients.some((id: unknown) => typeof id !== 'string' || !memberIds.includes(id))
    )
      return [leadId];
    return value.recipients as string[];
  } catch {
    return [leadId];
  }
}
export function resumeRoot(tasks: RoutingTask[]) {
  const latest = [...tasks].sort(
    (a, b) => (b.order || b.createdAt) - (a.order || a.createdAt) || b.id.localeCompare(a.id),
  )[0];
  if (!latest) return undefined;
  const request = tasks.filter((t) => t.requestId === latest.requestId);
  const newest = (status: string) =>
    request
      .filter((t) => t.status === status)
      .sort(
        (a, b) => (b.order || b.createdAt) - (a.order || a.createdAt) || b.id.localeCompare(a.id),
      )[0];
  return newest('stopped') || newest('error');
}
