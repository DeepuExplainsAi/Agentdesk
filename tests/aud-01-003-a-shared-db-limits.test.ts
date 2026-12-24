import { it, expect } from 'vitest';
import { SHARED_DB_LIMITS, checkSharedQuery, capRows } from '../server/shared-db-limits';

// Spec file 01 row 003 and section 4.1: Agent Shared Database Host hard execution caps.
// Pure checks: SQL length, bound parameter count and bytes, rows and bytes returned, characters per cell.

it('declares the spec caps', () => {
  expect(SHARED_DB_LIMITS).toEqual({
    maxSqlChars: 20000,
    maxParams: 100,
    maxParamBytes: 1000000,
    maxRows: 500,
    maxResultBytes: 256000,
    maxCellChars: 2000,
  });
});

it('refuses SQL longer than 20,000 characters and accepts exactly 20,000', () => {
  expect(checkSharedQuery('x'.repeat(20000), []).ok).toBe(true);
  const over = checkSharedQuery('x'.repeat(20001), []);
  expect(over.ok).toBe(false);
});

it('refuses more than 100 bound parameters and accepts exactly 100', () => {
  const hundred = Array.from({ length: 100 }, () => 1);
  expect(checkSharedQuery('select ?', hundred).ok).toBe(true);
  expect(checkSharedQuery('select ?', [...hundred, 1]).ok).toBe(false);
});

it('refuses bound parameters totalling more than 1,000,000 bytes', () => {
  const big = 'a'.repeat(600000);
  expect(checkSharedQuery('select ?, ?', [big, big]).ok).toBe(false);
  expect(checkSharedQuery('select ?, ?', [big, 'b']).ok).toBe(true);
});

it('refuses a parameter type the host cannot bind', () => {
  expect(checkSharedQuery('select ?', [{ nested: true }]).ok).toBe(false);
});

it('caps returned rows at 500', () => {
  const rows = Array.from({ length: 600 }, (_, i) => ({ n: i }));
  const out = capRows(rows);
  expect(out.rows.length).toBe(500);
  expect(out.truncated).toBe(true);
});

it('caps each cell at 2,000 characters', () => {
  const out = capRows([{ text: 'y'.repeat(5000) }]);
  expect(String(out.rows[0].text).length).toBe(2000);
});

it('stops adding rows once the serialized result would exceed 256,000 bytes', () => {
  const rows = Array.from({ length: 200 }, () => ({ text: 'z'.repeat(2000) }));
  const out = capRows(rows);
  const bytes = Buffer.byteLength(JSON.stringify(out.rows));
  expect(bytes).toBeLessThanOrEqual(256000);
  expect(out.rows.length).toBeLessThan(200);
  expect(out.truncated).toBe(true);
});
