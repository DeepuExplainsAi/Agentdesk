// Spec file 00, row 257: attention routing. Pure. The auto-detach timer is not here (no interval in the spec).

export const ATTENTION_KINDS = ['approval', 'question', 'vault', 'wallet'] as const;
export type AttentionKind = (typeof ATTENTION_KINDS)[number];
export const ATTENTION_SURFACES = [
  'main-window',
  'dynamic-island',
  'agent-dock',
  'push-notification',
  'smartwatch-relay',
] as const;
export type AttentionEntry = { id: string; kind: AttentionKind };

export function attentionSurfaces(kind: AttentionKind): readonly string[] {
  if (!(ATTENTION_KINDS as readonly string[]).includes(kind)) throw new Error('Unknown attention kind');
  return ATTENTION_SURFACES;
}

export function addAttention(queue: AttentionEntry[], entry: AttentionEntry): AttentionEntry[] {
  attentionSurfaces(entry.kind);
  const existing = queue.find((item) => item.id === entry.id);
  if (existing) {
    if (existing.kind !== entry.kind) throw new Error('Request already queued with a different kind');
    return queue;
  }
  return [...queue, entry];
}
