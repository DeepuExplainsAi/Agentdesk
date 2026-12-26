export type ThreadActivity = 'needs-you' | 'working' | 'waiting' | 'ready';
/** Activity belongs to the thread, not to its agent's unrelated main conversation. */
export function threadActivity(
  thread: { id: string },
  deliveries: readonly { conversationId: string; status: string }[],
  questions: readonly { conversationId: string; status: string }[],
): ThreadActivity {
  if (questions.some((q) => q.conversationId === thread.id && q.status === 'pending'))
    return 'needs-you';
  const runs = deliveries.filter((d) => d.conversationId === thread.id);
  if (runs.some((d) => d.status === 'running')) return 'working';
  if (runs.some((d) => d.status === 'queued' || d.status === 'held')) return 'waiting';
  return 'ready';
}

export function threadHasWork(
  thread: { id: string },
  deliveries: readonly { conversationId: string; status: string }[],
) {
  return deliveries.some(
    (d) => d.conversationId === thread.id && ['running', 'queued', 'held'].includes(d.status),
  );
}
