import { expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

it('keeps tracked and new non-ignored source and narratives neutral, excluding only the rule dictionary', () => {
  const dictionary = 'scripts/forbidden-words.txt';
  const rules = readFileSync(dictionary, 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((s) => new RegExp(s, 'i'));
  expect(rules.length).toBeGreaterThanOrEqual(5);
  const violations: string[] = [];
  for (const file of execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
    { maxBuffer: 16 * 1024 * 1024 },
  )
    .toString()
    .split('\0')) {
    if (!file || file === dictionary || !existsSync(file)) continue;
    const bytes = readFileSync(file);
    if (bytes.includes(0)) continue;
    const text = bytes.toString('utf8');
    for (const [i, line] of text.split(/\r?\n/).entries())
      if (rules.some((r) => r.test(line)) || rules.some((r) => r.test(file)))
        violations.push(`${file}:${i + 1}`);
  }
  expect(violations).toEqual([]);
});
