import { it, expect } from 'vitest';
import { challengeState } from '../server/browser-depth';

// AUD-04-067 (remaining clause): a blocked state for bot-protection, access-denied and HTTP 403 block pages.
it('reports blocked for an HTTP 403 page and for bot-protection or access-denied text', () => {
  expect(challengeState('Forbidden', false, 403)).toBe('blocked');
  expect(challengeState('Request blocked by bot protection', false)).toBe('blocked');
  expect(challengeState('Access Denied. You do not have permission.', false)).toBe('blocked');
});

it('keeps human verification as needs-user and a clean page as cleared', () => {
  expect(challengeState('Please verify you are human', false, 403)).toBe('needs-user');
  expect(challengeState('Welcome back', false, 200)).toBe('cleared');
  expect(challengeState('Welcome back', true)).toBe('needs-user');
});
