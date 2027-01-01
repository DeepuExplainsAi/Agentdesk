import { it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Review finding 9: the r16QuestionKeys hint says the up arrow and the 1 to 4 shortcuts apply to the
// first pending question, in every locale.
const dir = join(process.cwd(), 'src/locales');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const hints = files.map((f) => ({
  file: f,
  value: JSON.parse(readFileSync(join(dir, f), 'utf8')).r16QuestionKeys as string | undefined,
}));

it('every locale defines the hint', () => {
  expect(files.length).toBe(12);
  for (const h of hints) expect(typeof h.value, h.file).toBe('string');
});

it('every hint names the up arrow and the 1 to 4 shortcuts', () => {
  for (const h of hints) {
    expect(h.value, h.file).toMatch(/↑/);
    expect(h.value, h.file).toMatch(/1\s*[–〜~-]\s*4/);
  }
});

it('the English hint says the shortcuts apply to the first pending question', () => {
  const en = hints.find((h) => h.file === 'en.json')!;
  expect(en.value).toContain('first pending question');
});
