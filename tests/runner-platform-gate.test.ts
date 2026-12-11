import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error plain .mjs helper
import { scanPersistent } from '../scripts/persistent-gate.mjs';

// Persistent-runner tests use process groups and POSIX signals. Every one of them must be
// gated on the platform, not only the one-shot test, so a Windows run skips them by rule.
// A test is persistent when its title says so or its body sets persistent: true (Batch 25 C1).
const files = ['tests/runner-persistent.test.ts', 'tests/runner-wiring.test.ts'];

it('every persistent-runner test is gated on the POSIX platform', () => {
  const ungated: string[] = [];
  let checked = 0;
  for (const file of files) {
    const scan = scanPersistent(readFileSync(file, 'utf8'));
    checked += scan.persistent.length;
    ungated.push(...scan.ungated.map((line: string) => `${file}:${line}`));
  }
  expect(checked).toBe(4);
  expect(ungated).toEqual([]);
});
