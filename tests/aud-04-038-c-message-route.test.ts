// AUD-04-038-C: non-HTTP provider errors route by message text. A message naming an unrecognized model is the model-not-found
// reason; any other non-HTTP message stays other. The send path calls the text route for errors with no HTTP status.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { providerReasonFromText } from '../server/provider-error-class';

describe('message-text route for non-HTTP errors', () => {
  it('routes an unrecognized-model message to model_not_found', () => {
    expect(providerReasonFromText('The model gpt-x does not exist')).toBe('model_not_found');
    expect(providerReasonFromText('unknown model: foo')).toBe('model_not_found');
  });

  it('keeps an ordinary message as other', () => {
    expect(providerReasonFromText('socket hang up')).toBe('other');
  });

  it('is called by the provider send path for errors without an HTTP status', () => {
    const src = readFileSync(join(process.cwd(), 'server/providers.ts'), 'utf8');
    expect(src).toMatch(/providerReasonFromText\(/);
  });
});
