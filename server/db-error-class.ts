// Spec file 01, row 1 (AUD-01-004-C): classifies an engine error by the low 8 bits of its code.
// 11 (SQLITE_CORRUPT) is corruption; 26 (SQLITE_NOTADB) is a file that is not a database. Pure.
export type DatabaseErrorCause = 'corrupt' | 'not-database' | 'other';

export function classifyDatabaseError(error: unknown): DatabaseErrorCause {
  const code = (error as { errcode?: unknown } | null)?.errcode;
  if (typeof code !== 'number') return 'other';
  const low = code & 0xff;
  if (low === 11) return 'corrupt';
  if (low === 26) return 'not-database';
  return 'other';
}
