import { it, expect } from 'vitest';
import { attentionSurfaces, addAttention, ATTENTION_SURFACES } from '../server/attention-queue';

// Spec file 00, row 257 (Attention Queue & Auto-Detach Timer Service): blocking approval, question, vault and
// wallet requests route to the listed surfaces. The auto-detach timer needs an interval the spec does not give.
it('routes each blocking request kind to all five listed surfaces', () => {
  for (const kind of ['approval', 'question', 'vault', 'wallet'] as const)
    expect(attentionSurfaces(kind)).toEqual(ATTENTION_SURFACES);
  expect(ATTENTION_SURFACES).toEqual([
    'main-window',
    'dynamic-island',
    'agent-dock',
    'push-notification',
    'smartwatch-relay',
  ]);
  expect(() => attentionSurfaces('credits' as any)).toThrow(/unknown/i);
});

it('keeps one queue entry per request id and refuses a duplicate with a different kind', () => {
  const first = addAttention([], { id: 'req-1', kind: 'vault' });
  expect(first).toHaveLength(1);
  const again = addAttention(first, { id: 'req-1', kind: 'vault' });
  expect(again).toHaveLength(1);
  expect(() => addAttention(first, { id: 'req-1', kind: 'wallet' })).toThrow(/different kind/i);
  expect(addAttention(first, { id: 'req-2', kind: 'question' })).toHaveLength(2);
});
