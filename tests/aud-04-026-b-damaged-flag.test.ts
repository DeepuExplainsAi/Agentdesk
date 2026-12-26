import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { markDamaged, isDamaged, assertSafeToOverwrite, causeChain, CAUSE_DEPTH } from '../server/damaged-database';

// Spec file 04 (AUD-04-026-B): corruption marks the database damaged so recovery flows never overwrite user
// files destructively. Verification reports up to cause depth 8.
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-damaged-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

it('marking the database damaged persists a flag that survives a fresh check', () => {
  expect(isDamaged(dir)).toBe(false);
  markDamaged(dir, 'corrupt');
  expect(existsSync(join(dir, 'damaged-database.json'))).toBe(true);
  expect(isDamaged(dir)).toBe(true);
});

it('a recovery overwrite is refused while the database is damaged', () => {
  markDamaged(dir, 'io');
  expect(() => assertSafeToOverwrite(dir)).toThrow(/damaged/i);
});

it('an overwrite is allowed when the database is not damaged', () => {
  expect(() => assertSafeToOverwrite(dir)).not.toThrow();
});

it('the cause chain is read to depth 8 and no further', () => {
  expect(CAUSE_DEPTH).toBe(8);
  let error: Error | undefined;
  for (let i = 0; i < 12; i++) error = new Error(`level ${i}`, { cause: error });
  const messages = causeChain(error!);
  expect(messages).toHaveLength(8);
  expect(messages[0]).toBe('level 11');
  expect(messages[7]).toBe('level 4');
});
