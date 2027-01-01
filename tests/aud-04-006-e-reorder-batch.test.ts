import { it, expect } from 'vitest';
import { commandSchemas } from '../shared/contracts';

// Spec file 04 section 6 (AUD-04-006-E): a reorder request carries up to 100 ids per batch.
const schema = (commandSchemas as any)['item.reorder'];
const ids = (n: number) => Array.from({ length: n }, (_, i) => `item-${i}`);

it('accepts a reorder batch of 100 ids and refuses 101', () => {
  expect(schema.safeParse({ kind: 'agents', ids: ids(100) }).success).toBe(true);
  expect(schema.safeParse({ kind: 'agents', ids: ids(101) }).success).toBe(false);
});
