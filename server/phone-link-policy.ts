// Spec file 00 row 664 (AUD-00-245-F): inbound policy of the phone bridge. Direct messages need an allowed contact and may be
// read-only. Group messages need an allowed group; a group with "every message" relays all messages, otherwise only messages
// that mention the agent; a read-only group records messages and relays none.
export type PhoneLinkPolicy = {
  contacts: Record<string, { readOnly: boolean }>;
  groups: Record<string, { everyMessage: boolean; readOnly: boolean }>;
};

export type InboundMessage = { sender: string; group?: string; mentionsAgent?: boolean };
export type InboundDecision =
  | { action: 'relay' | 'read-only' }
  | { action: 'refuse'; reason: 'contact not allowed' | 'group not allowed' | 'not addressed to the agent' };

export function decideInbound(policy: PhoneLinkPolicy, message: InboundMessage): InboundDecision {
  if (message.group === undefined) {
    const contact = policy.contacts[message.sender];
    if (!contact) return { action: 'refuse', reason: 'contact not allowed' };
    return { action: contact.readOnly ? 'read-only' : 'relay' };
  }
  const group = policy.groups[message.group];
  if (!group) return { action: 'refuse', reason: 'group not allowed' };
  if (group.readOnly) return { action: 'read-only' };
  if (group.everyMessage || message.mentionsAgent === true) return { action: 'relay' };
  return { action: 'refuse', reason: 'not addressed to the agent' };
}
