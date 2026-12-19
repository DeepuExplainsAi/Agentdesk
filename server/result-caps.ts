// Spec file 01, section 6 row (AUD-01-047): caps on a query result. Rows and bytes truncate with a flag; a cell over
// its limit refuses the result. Decision recorded in tests/aud-01-047-b-result-caps.test.ts.
export const RESULT_MAX_ROWS = 500;
export const RESULT_MAX_BYTES = 256000;
export const CELL_MAX_CHARS = 2000;

export type ResultRow = Record<string, unknown>;
export type CappedResult =
  | { ok: true; rows: ResultRow[]; truncated: boolean }
  | { ok: false; reason: 'cell-too-large' };

export function capResult(rows: ResultRow[]): CappedResult {
  for (const row of rows)
    for (const value of Object.values(row))
      if (typeof value === 'string' && value.length > CELL_MAX_CHARS) return { ok: false, reason: 'cell-too-large' };
  const kept: ResultRow[] = [];
  let bytes = 2; // the enclosing brackets of the JSON array
  for (const row of rows) {
    if (kept.length >= RESULT_MAX_ROWS) return { ok: true, rows: kept, truncated: true };
    const size = Buffer.byteLength(JSON.stringify(row), 'utf8') + (kept.length > 0 ? 1 : 0);
    if (bytes + size > RESULT_MAX_BYTES) return { ok: true, rows: kept, truncated: true };
    kept.push(row);
    bytes += size;
  }
  return { ok: true, rows: kept, truncated: false };
}
