import { createHash } from 'node:crypto';

export const digest = (text: string) => createHash('sha256').update(text).digest('hex');
export function assertFreeModel(model: unknown): asserts model is string {
  if (
    typeof model !== 'string' ||
    !model.endsWith(':free') ||
    !/^[a-zA-Z0-9_./:-]{1,115}:free$/.test(model)
  )
    throw new Error('An explicit free-suffix model is required');
}
export function selectFreeModels(data: unknown): string[] {
  if (!data || typeof data !== 'object' || !Array.isArray((data as any).data))
    throw new Error('Invalid model catalog');
  return [
    ...new Set<string>(
      (data as any).data
        .filter((row: any) => {
          try {
            assertFreeModel(row.id);
          } catch {
            return false;
          }
          return (
            row.pricing &&
            ['prompt', 'completion'].every((key) =>
              ['0', '0.0', '0.00', 0].includes(row.pricing[key]),
            ) &&
            Array.isArray(row.supported_parameters) &&
            row.supported_parameters.includes('tools')
          );
        })
        .map((row: any) => row.id),
    ),
  ]
    .sort()
    .slice(0, 3);
}
export function redact(text: string, secrets: string[]) {
  for (const secret of secrets.filter(Boolean).sort((a, b) => b.length - a.length))
    text = text.split(secret).join('[REDACTED]');
  return text;
}
export async function until(test: () => boolean, timeoutMs = 150000) {
  const end = Date.now() + timeoutMs;
  while (!test()) {
    if (Date.now() >= end) throw new Error('Verification deadline exceeded');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}
export type SafeFailure = { type: string; code?: string; status?: number };
export function safeFailure(error: unknown): SafeFailure {
  const e = error as any;
  return {
    type: ['Error', 'TypeError', 'TimeoutError', 'AbortError'].includes(e?.name) ? e.name : 'Error',
    ...(typeof e?.cause?.code === 'string' && /^[A-Z_0-9]{1,40}$/.test(e.cause.code)
      ? { code: e.cause.code }
      : {}),
    ...(Number.isInteger(e?.status) ? { status: e.status } : {}),
  };
}
