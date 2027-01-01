import { describe, it, expect } from 'vitest';
import { structuredAnswersAllowed } from '../server/prompt-limits';

// Spec file 04 row 004: structured prompts allow 32 answers per question and 100,000 characters of total answer text.
describe('AUD-04-004-B structured prompt answer totals', () => {
  it('allows answers within the per-question count and the total character cap', () => {
    expect(structuredAnswersAllowed([['yes'], ['no', 'maybe']])).toBe(true);
  });

  it('refuses more than 32 answers to one question', () => {
    const answers = Array.from({ length: 33 }, (_, i) => `a${i}`);
    expect(structuredAnswersAllowed([answers])).toBe(false);
  });

  it('allows exactly 100,000 total answer characters and refuses one more', () => {
    expect(structuredAnswersAllowed([['x'.repeat(60_000)], ['y'.repeat(40_000)]])).toBe(true);
    expect(structuredAnswersAllowed([['x'.repeat(60_000)], ['y'.repeat(40_001)]])).toBe(false);
  });

  it('counts characters across questions, not per answer only', () => {
    expect(structuredAnswersAllowed([['x'.repeat(50_000)], ['y'.repeat(50_000)], ['z']])).toBe(false);
  });
});
