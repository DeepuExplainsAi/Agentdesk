import { narrationVisible } from './response-style.ts';
import type { Delivery, Message } from './types';
export function messageRun(message: Message, deliveries: Delivery[]) {
  return deliveries.find(
    (d) =>
      d.id === (message.deliveryId || message.id) && d.conversationId === message.conversationId,
  );
}
export function hiddenQuietMessage(message: Message, deliveries: Delivery[]) {
  const run = messageRun(message, deliveries);
  return !!(run?.quiet || run?.quietPending);
}
export function sidebarPreview(
  messages: Message[],
  deliveries: Delivery[],
  agentId: string,
  responseStyle?: unknown,
) {
  return messages
    .filter(
      (m) =>
        m.agentId === agentId &&
        !m.deletedAt &&
        !hiddenQuietMessage(m, deliveries) &&
        narrationVisible(m, responseStyle),
    )
    .at(-1)
    ?.text.slice(0, 70);
}
