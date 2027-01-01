// Spec file 01 row 87 (AUD-01-087): input caps and the output schema for the channel triage router. Pure.

export const TRIAGE_LIMITS = { textChars: 600, payloadBytes: 20 * 1024, contextBytes: 120 * 1024 } as const;

export type TriageInput = { text: string; payload: string; context: string };
export type TriageCheck = { ok: true } | { ok: false; field: 'text' | 'payload' | 'context' };

/** Refuses triage input over a cap; the first field over its cap is named. */
export function checkTriageInput(input: TriageInput): TriageCheck {
  if (input.text.length > TRIAGE_LIMITS.textChars) return { ok: false, field: 'text' };
  if (Buffer.byteLength(input.payload, 'utf8') > TRIAGE_LIMITS.payloadBytes)
    return { ok: false, field: 'payload' };
  if (Buffer.byteLength(input.context, 'utf8') > TRIAGE_LIMITS.contextBytes)
    return { ok: false, field: 'context' };
  return { ok: true };
}

export type TriageDecision =
  | { decision: 'route'; targets: string[] }
  | { decision: 'task'; taskId: string }
  | { decision: 'idle' };

const hasExactKeys = (o: Record<string, unknown>, keys: string[]) =>
  Object.keys(o).length === keys.length && keys.every((k) => Object.prototype.hasOwnProperty.call(o, k));

/** Accepts only the three documented answers, with exact member IDs; anything else is rejected (null). */
export function parseTriageDecision(raw: unknown, memberIds: string[]): TriageDecision | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (o.decision === 'route') {
    if (!hasExactKeys(o, ['decision', 'targets']) || !Array.isArray(o.targets)) return null;
    const targets = o.targets as unknown[];
    if (targets.length === 0 || !targets.every((t) => typeof t === 'string')) return null;
    const names = targets as string[];
    if (new Set(names).size !== names.length) return null;
    if (!names.every((t) => memberIds.includes(t))) return null;
    return { decision: 'route', targets: names };
  }
  if (o.decision === 'task') {
    if (!hasExactKeys(o, ['decision', 'taskId']) || typeof o.taskId !== 'string' || !o.taskId) return null;
    return { decision: 'task', taskId: o.taskId };
  }
  if (o.decision === 'idle') {
    if (!hasExactKeys(o, ['decision'])) return null;
    return { decision: 'idle' };
  }
  return null;
}
