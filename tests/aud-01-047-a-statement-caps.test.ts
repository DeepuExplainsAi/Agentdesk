import { it, expect } from 'vitest';
import { checkStatementCaps, STATEMENT_MAX_SQL, STATEMENT_MAX_PARAMS, STATEMENT_MAX_PARAM_BYTES } from '../server/statement-caps';

// Spec file 01, section 6 row (AUD-01-047): max SQL string 20,000 characters; max 100 bound parameters, and
// 1,000,000 bytes in total. Over a cap the statement is refused, never truncated. Each cap is tested at the value and one over.
it('uses the spec values', () => {
  expect(STATEMENT_MAX_SQL).toBe(20000);
  expect(STATEMENT_MAX_PARAMS).toBe(100);
  expect(STATEMENT_MAX_PARAM_BYTES).toBe(1000000);
});

it('accepts a statement at the SQL length cap and refuses one character over', () => {
  expect(checkStatementCaps('x'.repeat(20000), [])).toEqual({ ok: true });
  expect(checkStatementCaps('x'.repeat(20001), [])).toEqual({ ok: false, reason: 'sql-too-long' });
});

it('accepts 100 parameters and refuses 101', () => {
  const hundred = Array.from({ length: 100 }, () => 1);
  expect(checkStatementCaps('SELECT ?', hundred)).toEqual({ ok: true });
  expect(checkStatementCaps('SELECT ?', [...hundred, 1])).toEqual({ ok: false, reason: 'too-many-params' });
});

it('accepts parameters totalling 1,000,000 bytes and refuses one byte over', () => {
  const exact = [Buffer.alloc(1000000)];
  expect(checkStatementCaps('SELECT ?', exact)).toEqual({ ok: true });
  expect(checkStatementCaps('SELECT ?', [Buffer.alloc(999999), Buffer.alloc(2)])).toEqual({ ok: false, reason: 'params-too-large' });
});

it('counts a string parameter by its UTF-8 bytes', () => {
  const emoji = '😀'.repeat(250000); // 4 bytes each: 1,000,000 bytes
  expect(checkStatementCaps('SELECT ?', [emoji])).toEqual({ ok: true });
  expect(checkStatementCaps('SELECT ?', [emoji + 'a'])).toEqual({ ok: false, reason: 'params-too-large' });
});
