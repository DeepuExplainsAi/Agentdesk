import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error plain .mjs helper
import { ungatedPersistentTests } from '../scripts/persistent-gate.mjs';

// Batch 25 C1: the platform gate reads the persistent flag, not only the title.
it('an ungated test that sets persistent: true is flagged even when its title does not say persistent', () => {
  const source = [
    "it('runs the fixture through the pool', async () => {",
    '  const def = {',
    '    id: "fixture",',
    '    persistent: true,',
    '  };',
    '});',
  ].join('\n');
  expect(ungatedPersistentTests(source)).toEqual(['1 runs the fixture through the pool']);
});

it('a gated test with the flag is not flagged', () => {
  const source = [
    "it.skipIf(!posix)('runs the fixture through the pool', async () => {",
    '  const def = { id: "fixture", persistent: true };',
    '});',
  ].join('\n');
  expect(ungatedPersistentTests(source)).toEqual([]);
});

it('a test without the flag or the word is not flagged', () => {
  const source = [
    "it('runs a one-shot turn', async () => {",
    '  const def = { id: "x" };',
    '});',
  ].join('\n');
  expect(ungatedPersistentTests(source)).toEqual([]);
});

it('the real persistent and wiring tests have no ungated persistent definitions', () => {
  for (const file of ['tests/runner-persistent.test.ts', 'tests/runner-wiring.test.ts']) {
    expect(ungatedPersistentTests(readFileSync(file, 'utf8')), file).toEqual([]);
  }
});
