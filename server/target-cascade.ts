// AUD-01-016-A: interactive element target resolution cascade. Pure: the browser engine supplies candidates.
// Order: revision-chained snapshot refs, selector, rendered text, accessibility role and label.
export const CASCADE = {
  actionTimeoutMs: 10_000,
  maxWaitMs: 30_000,
  queueWaitMs: 120_000,
  clickPressRetries: 3,
} as const;

export type CascadeKind = 'snapshot-ref' | 'selector' | 'text' | 'a11y';
export interface Candidate {
  ref?: string;
  generation?: number;
  box: { x: number; y: number; w: number; h: number };
  description: string;
  fingerprint: string;
}
export interface CascadeSource {
  kind: CascadeKind;
  candidates: Candidate[];
}
export type Resolution =
  | { status: 'found'; kind: CascadeKind; candidate: Candidate }
  | { status: 'ambiguous'; kind: CascadeKind; candidates: { box: Candidate['box']; description: string }[] }
  | { status: 'not-found' };

export function resolveTarget(input: { generation: number; sources: CascadeSource[] }): Resolution {
  for (const source of input.sources) {
    // A snapshot ref is valid only for the document generation it was taken in; a navigation invalidates it.
    const usable =
      source.kind === 'snapshot-ref'
        ? source.candidates.filter((c) => c.generation === input.generation)
        : source.candidates;
    if (usable.length === 0) continue;
    if (usable.length > 1)
      return {
        status: 'ambiguous',
        kind: source.kind,
        candidates: usable.map((c) => ({ box: c.box, description: c.description })),
      };
    return { status: 'found', kind: source.kind, candidate: usable[0] };
  }
  return { status: 'not-found' };
}

// State-changing actions compare the fingerprint of the resolved node with the one seen just before dispatch.
export function verifyFingerprint(resolved: string, current: string): boolean {
  return resolved === current;
}
