import { it, expect } from 'vitest';
import { deliveryOrigin, orderForDrain } from '../server/turn-scheduler';

// Spec file 01 section 7.2 (slot arbitration, human first) applied to the drain of spec file 00 row 249.
// Origin is read from the queued delivery: a routine run, an agent-to-agent delegation, a background task
// or a plain chat turn from the human.
const base = { id: 'd', agentId: 'a', conversationId: 'c', clientMessageId: 'm', text: '', status: 'queued', queueOrder: 0, createdAt: 0, lane: 'main' } as const;

it('maps a delivery to its origin', () => {
  expect(deliveryOrigin({ ...base } as any)).toBe('human');
  expect(deliveryOrigin({ ...base, routineId: 'r1' } as any)).toBe('routine');
  expect(deliveryOrigin({ ...base, parentDeliveryId: 'p' } as any)).toBe('agent');
  expect(deliveryOrigin({ ...base, delegationPath: ['x'] } as any)).toBe('agent');
  expect(deliveryOrigin({ ...base, lane: 'task' } as any)).toBe('background');
});

it('orders human turns first, then the oldest within the same rank', () => {
  const list: any[] = [
    { ...base, id: 'bg-old', lane: 'task', createdAt: 1 },
    { ...base, id: 'routine', routineId: 'r', createdAt: 2 },
    { ...base, id: 'human-new', createdAt: 9 },
    { ...base, id: 'human-old', createdAt: 3 },
  ];
  expect(orderForDrain(list).map((d) => d.id)).toEqual(['human-old', 'human-new', 'bg-old', 'routine']);
});

it('does not reorder deliveries that are not queued (they are filtered out)', () => {
  const list: any[] = [{ ...base, id: 'done', status: 'complete', createdAt: 1 }, { ...base, id: 'q', createdAt: 2 }];
  expect(orderForDrain(list).map((d) => d.id)).toEqual(['q']);
});
