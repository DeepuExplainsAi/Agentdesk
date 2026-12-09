import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Persistent-runner tests use process groups and POSIX signals. Every one of them must be
// gated on the platform, not only the one-shot test, so a Windows run skips them by rule.
const files = ['tests/runner-persistent.test.ts', 'tests/runner-wiring.test.ts'];
const persistentTitles = /persistent/i;

it('every persistent-runner test is gated on the POSIX platform', () => {
  const ungated: string[] = [];
  let checked = 0;
  for (const file of files) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      const m = line.match(/^it(\.skipIf\(!posix\))?\(\s*(.*)$/);
      if (!m) return;
      // The title is on this line or the next one.
      const title = (m[2] || lines[i + 1] || '').trim();
      if (!persistentTitles.test(title) && !persistentTitles.test(lines[i + 1] || '')) return;
      checked++;
      if (!m[1]) ungated.push(`${file}:${i + 1} ${title.slice(0, 70)}`);
    });
  }
  expect(checked).toBe(4);
  expect(ungated).toEqual([]);
});
