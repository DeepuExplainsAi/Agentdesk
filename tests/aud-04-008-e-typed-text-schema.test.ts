import { it, expect } from 'vitest';
import { commandSchemas } from '../shared/contracts';
import { BROWSER_BOUNDS } from '../server/browser-bounds';

// AUD-04-008 (typed text clause): typed browser text inputs are up to 50,000 characters (spec), not 10,000.
const text = (n: number) => 'a'.repeat(n);

it('browser.action accepts 50,000 typed characters and refuses one more', () => {
  const schema = (commandSchemas as any)['browser.action'];
  const base = { id: 'tab1', kind: 'type' };
  expect(schema.safeParse({ ...base, text: text(BROWSER_BOUNDS.typedTextChars) }).success).toBe(true);
  expect(schema.safeParse({ ...base, text: text(BROWSER_BOUNDS.typedTextChars + 1) }).success).toBe(false);
});

it('browser.agentAction accepts 50,000 typed characters and refuses one more', () => {
  const schema = (commandSchemas as any)['browser.agentAction'];
  const base = { id: 'tab1', agentId: 'a1', kind: 'type' };
  expect(schema.safeParse({ ...base, text: text(BROWSER_BOUNDS.typedTextChars) }).success).toBe(true);
  expect(schema.safeParse({ ...base, text: text(BROWSER_BOUNDS.typedTextChars + 1) }).success).toBe(false);
});
