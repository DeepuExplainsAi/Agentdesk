// Spec file 00 row 664 (AUD-00-245-K): handles one inbound phone message. The message is validated, a repeated or echoed id is
// dropped, and the inbound policy decides relay, read-only or refuse. The decision is recorded as metadata only; the message text
// is not stored. With no allowlist set, the policy refuses every contact.
import { z } from 'zod';
import type { Store } from './db';
import { LoopGuard } from './phone-link-guard';
import { decideInbound, type PhoneLinkPolicy } from './phone-link-policy';

const inboundMessage = z.object({
  messageId: z.string().min(1).max(200),
  sender: z.string().min(1).max(200),
  group: z.string().min(1).max(200).optional(),
  mentionsAgent: z.boolean().optional(),
  text: z.string().max(10000),
});

export const EMPTY_POLICY: PhoneLinkPolicy = { contacts: {}, groups: {} };

export type InboundResult = { ok: true; action: string } | { ok: false; reason: 'invalid' | 'duplicate' };

export function createPhoneInbound(store: Store, policy: () => PhoneLinkPolicy, now: () => number = Date.now) {
  const guard = new LoopGuard();
  return {
    receive(raw: string): InboundResult {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return { ok: false, reason: 'invalid' };
      }
      const checked = inboundMessage.safeParse(parsed);
      if (!checked.success) return { ok: false, reason: 'invalid' };
      const message = checked.data;
      const at = now();
      if (guard.isOwnEcho(message.messageId, at) || store.get('phoneHistory', message.messageId))
        return { ok: false, reason: 'duplicate' };
      guard.remember(message.messageId, at);
      const decision = decideInbound(policy(), {
        sender: message.sender,
        group: message.group,
        mentionsAgent: message.mentionsAgent,
      });
      store.put('phoneHistory', {
        id: message.messageId,
        at,
        sender: message.sender,
        group: message.group ?? null,
        action: decision.action,
        reason: 'reason' in decision ? decision.reason : null,
      });
      return { ok: true, action: decision.action };
    },
  };
}
