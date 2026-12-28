import { it, expect } from 'vitest';
import { commandSchemas } from '../shared/contracts';
import { BROWSER_BOUNDS } from '../server/browser-bounds';

// AUD-04-008 (remaining clause): browser address up to 8,192 characters (spec), not 2,000.
const url = (n: number) => 'https://example.test/' + 'a'.repeat(n - 'https://example.test/'.length);

it('the browser address limit is 8,192 characters', () => {
  expect(BROWSER_BOUNDS.addressChars).toBe(8_192);
});

it('browser.navigate accepts an 8,192-character address and refuses one more', () => {
  const schema = (commandSchemas as any)['browser.navigate'];
  expect(schema.safeParse({ id: 'b1', url: url(8_192) }).success).toBe(true);
  expect(schema.safeParse({ id: 'b1', url: url(8_193) }).success).toBe(false);
});

it('browser.open accepts an 8,192-character address and refuses one more', () => {
  const schema = (commandSchemas as any)['browser.open'];
  const base = { agentId: 'a1' };
  expect(schema.safeParse({ ...base, url: url(8_192) }).success).toBe(true);
  expect(schema.safeParse({ ...base, url: url(8_193) }).success).toBe(false);
});
