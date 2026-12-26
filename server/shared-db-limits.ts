// Spec file 01 row 003 and section 4.1 (AUD-01-003-A): Agent Shared Database Host execution caps. Pure.

export const SHARED_DB_LIMITS = {
  maxSqlChars: 20000,
  maxParams: 100,
  maxParamBytes: 1000000,
  maxRows: 500,
  maxResultBytes: 256000,
  maxCellChars: 2000,
} as const;

export type SharedQueryCheck = { ok: true } | { ok: false; reason: string };

function paramBytes(value: unknown): number | null {
  if (typeof value === 'string') return Buffer.byteLength(value, 'utf8');
  if (value instanceof Uint8Array) return value.byteLength;
  if (
    value === null ||
    typeof value === 'number' ||
    typeof value === 'bigint' ||
    typeof value === 'boolean'
  )
    return 8;
  return null;
}

/** Refuses a query whose SQL text, bound parameter count, parameter types or parameter bytes exceed the caps. */
export function checkSharedQuery(sql: string, params: unknown[]): SharedQueryCheck {
  if (sql.length > SHARED_DB_LIMITS.maxSqlChars)
    return { ok: false, reason: 'SQL text is too long' };
  if (params.length > SHARED_DB_LIMITS.maxParams)
    return { ok: false, reason: 'Too many bound parameters' };
  let total = 0;
  for (const value of params) {
    const bytes = paramBytes(value);
    if (bytes === null) return { ok: false, reason: 'Unsupported parameter type' };
    total += bytes;
  }
  if (total > SHARED_DB_LIMITS.maxParamBytes)
    return { ok: false, reason: 'Bound parameters are too large' };
  return { ok: true };
}

/**
 * Caps returned rows: at most 500 rows, each string cell at 2,000 characters, and stops adding rows
 * once the serialized result would pass 256,000 bytes.
 */
export function capRows(rows: Record<string, unknown>[]): {
  rows: Record<string, unknown>[];
  truncated: boolean;
} {
  const out: Record<string, unknown>[] = [];
  let bytes = 2; // the surrounding JSON array brackets
  let truncated = false;
  for (const row of rows) {
    if (out.length >= SHARED_DB_LIMITS.maxRows) {
      truncated = true;
      break;
    }
    const capped: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(row)) {
      capped[key] =
        typeof value === 'string' && value.length > SHARED_DB_LIMITS.maxCellChars
          ? value.slice(0, SHARED_DB_LIMITS.maxCellChars)
          : value;
    }
    const rowBytes = Buffer.byteLength(JSON.stringify(capped)) + (out.length > 0 ? 1 : 0);
    if (bytes + rowBytes > SHARED_DB_LIMITS.maxResultBytes) {
      truncated = true;
      break;
    }
    out.push(capped);
    bytes += rowBytes;
  }
  return { rows: out, truncated };
}
