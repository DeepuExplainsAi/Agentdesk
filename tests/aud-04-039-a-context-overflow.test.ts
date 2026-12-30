import { describe, it, expect } from 'vitest';
import { contextOverflowAction, isContextOverflowText } from '../server/context-overflow';

// Spec file 04 row 039: context-length-exceeded strings trigger emergency compaction or fresh-session guidance.
// Reading recorded: one emergency compaction per overflow; if the overflow comes again after it, fresh-session guidance.
describe('AUD-04-039-A context window overflow', () => {
  it('recognises context-length-exceeded provider strings', () => {
    expect(isContextOverflowText('Error: context length exceeded for this model')).toBe(true);
    expect(isContextOverflowText('context_length_exceeded')).toBe(true);
    expect(isContextOverflowText('prompt is too long: 250000 tokens > 200000 maximum')).toBe(true);
    expect(isContextOverflowText('rate limit reached')).toBe(false);
  });

  it('runs one emergency compaction first', () => {
    expect(contextOverflowAction('context length exceeded', 0)).toBe('emergency-compact');
  });

  it('gives fresh-session guidance once compaction has already been tried', () => {
    expect(contextOverflowAction('context length exceeded', 1)).toBe('fresh-session-guidance');
  });

  it('does nothing for an error that is not an overflow', () => {
    expect(contextOverflowAction('invalid api key', 0)).toBe('none');
  });
});
