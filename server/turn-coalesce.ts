// Spec file 01, section 7.1: turn coalescing and mid-turn steering. Pure.
export type QueuedItem = {
  id: string;
  kind: 'human' | 'agent-reply' | 'plan-continuation' | 'other';
  steered: boolean;
  createdAt: number;
};

/** The head (oldest) item plus co-queued agent replies and plan continuations, oldest first. */
export function coalesceBatch<T extends QueuedItem>(queued: T[]): T[] {
  if (queued.length === 0) return [];
  const ordered = [...queued].sort((a, b) => a.createdAt - b.createdAt);
  const [head, ...rest] = ordered;
  const co = rest.filter((m) => m.kind === 'agent-reply' || m.kind === 'plan-continuation');
  return [head, ...co];
}

/** Human messages flagged as steered, to inject into a running turn. */
export function steeredMessages<T extends QueuedItem>(queued: T[]): T[] {
  return queued.filter((m) => m.kind === 'human' && m.steered);
}
