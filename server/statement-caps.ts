// Spec file 01, section 6 row (AUD-01-047): hard caps on a statement. Over a cap the statement is refused, not truncated.
export const STATEMENT_MAX_SQL = 20000;
export const STATEMENT_MAX_PARAMS = 100;
export const STATEMENT_MAX_PARAM_BYTES = 1000000;

export type CapResult = { ok: true } | { ok: false; reason: 'sql-too-long' | 'too-many-params' | 'params-too-large' };

function byteLength(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'string') return Buffer.byteLength(value, 'utf8');
  if (value instanceof Uint8Array) return value.byteLength;
  if (typeof value === 'number' || typeof value === 'bigint' || typeof value === 'boolean') return 8;
  return Buffer.byteLength(JSON.stringify(value) ?? '', 'utf8');
}

export function checkStatementCaps(sql: string, params: unknown[]): CapResult {
  if (sql.length > STATEMENT_MAX_SQL) return { ok: false, reason: 'sql-too-long' };
  if (params.length > STATEMENT_MAX_PARAMS) return { ok: false, reason: 'too-many-params' };
  const bytes = params.reduce<number>((sum, p) => sum + byteLength(p), 0);
  if (bytes > STATEMENT_MAX_PARAM_BYTES) return { ok: false, reason: 'params-too-large' };
  return { ok: true };
}
