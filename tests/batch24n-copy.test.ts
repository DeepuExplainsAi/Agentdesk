import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Batch 24n B4: the category note in the marketplace reads as a sentence: "All categories are ...".
it('the all-categories note uses the plural verb in the source catalog', () => {
  const en = JSON.parse(readFileSync('src/locales/en.json', 'utf8'));
  expect(en.soonAllShown).toBe('All categories are already showing.');
});
