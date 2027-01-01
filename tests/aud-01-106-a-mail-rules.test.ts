import { it, expect } from 'vitest';
import { matchMailRule, batchUids, MAIL_RULE_BATCH } from '../server/mail-rules';

// AUD-01-106-A: the IDLE watcher's rule engine. Exact sender rules are checked before domain rules; among domain rules
// the longest matching suffix (on a label boundary) wins. Moves go in batches of 100 UIDs.
const rules = [
  { id: 'd1', kind: 'domain' as const, value: 'example.com', target: 'Folder A' },
  { id: 'd2', kind: 'domain' as const, value: 'mail.example.com', target: 'Folder B' },
  { id: 's1', kind: 'sender' as const, value: 'boss@example.com', target: 'Folder C' },
];

it('exact sender rules win over any domain rule', () => {
  expect(matchMailRule('Boss@Example.com', rules)?.id).toBe('s1');
});

it('the longest matching domain suffix wins, on a label boundary', () => {
  expect(matchMailRule('a@x.mail.example.com', rules)?.id).toBe('d2');
  expect(matchMailRule('a@shop.example.com', rules)?.id).toBe('d1');
  expect(matchMailRule('a@notexample.com', rules)).toBeNull();
});

it('batches moves 100 UIDs at a time', () => {
  expect(MAIL_RULE_BATCH).toBe(100);
  const uids = Array.from({ length: 250 }, (_, i) => i + 1);
  expect(batchUids(uids).map((b) => b.length)).toEqual([100, 100, 50]);
  expect(batchUids([])).toEqual([]);
});
