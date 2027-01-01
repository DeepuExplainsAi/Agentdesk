import type { Delivery, Message } from '../shared/types';

/**
 * The messages a turn may send to its provider as history. One boundary applies to every role: a
 * message belongs to the turn of its question. A question is its own turn; an answer belongs to the
 * turn of the delivery it came from. A turn is included when its question was created before the turn
 * being sent, and that turn is always included. So a later turn's answer is excluded together with its
 * question, whatever time the answer was written. A replaced turn (edited by the user) is never included.
 */
export function turnHistory(messages: Message[], d: Pick<Delivery, 'id' | 'createdAt'>): Message[] {
  const questionAt = new Map<string, number>();
  const replaced = new Set<string>();
  for (const m of messages)
    if (m.role === 'user') {
      questionAt.set(m.id, m.createdAt);
      if (m.replacedBy) replaced.add(m.id);
    }
  return messages.filter((m) => {
    const turn = m.role === 'user' ? m.id : m.deliveryId;
    // An edit replaces its question and every answer to it; neither goes to the provider again.
    if (m.replacedBy || (turn && replaced.has(turn))) return false;
    if (turn && turn === d.id) return true;
    const at = (turn ? questionAt.get(turn) : undefined) ?? m.createdAt;
    return at < d.createdAt;
  });
}
