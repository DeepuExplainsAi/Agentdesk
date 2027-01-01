import { it, expect } from 'vitest';
import { turnHistory } from '../server/turn-history';
import type { Message } from '../shared/types';

const m = (over: Partial<Message>) =>
  ({
    id: 'x',
    conversationId: 'c',
    agentId: 'a',
    role: 'assistant',
    text: '',
    status: 'complete',
    createdAt: 0,
    pinned: false,
    ...over,
  }) as Message;

it('one boundary for every role: an answer follows its question, not its own write time', () => {
  const messages = [
    m({ id: 'u0', role: 'user', createdAt: 50 }),
    m({ id: 'a0', deliveryId: 'u0', createdAt: 400 }), // written late, still part of turn u0
    m({ id: 'u1', role: 'user', createdAt: 100 }),
    m({ id: 'u2', role: 'user', createdAt: 200 }),
    m({ id: 'a2', deliveryId: 'u2', createdAt: 205 }),
  ];
  const ids = turnHistory(messages, { id: 'u1', createdAt: 100 }).map((x) => x.id);
  expect(ids).toEqual(['u0', 'a0', 'u1']);
});

it('keeps the sent turn own answer and drops messages with no turn that is later', () => {
  const messages = [
    m({ id: 'u1', role: 'user', createdAt: 100 }),
    m({ id: 'a1', deliveryId: 'u1', createdAt: 120 }),
    m({ id: 'loose', createdAt: 300 }),
  ];
  expect(turnHistory(messages, { id: 'u1', createdAt: 100 }).map((x) => x.id)).toEqual([
    'u1',
    'a1',
  ]);
});
