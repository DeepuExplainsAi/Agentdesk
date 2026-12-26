import { it, expect } from 'vitest';
import { decideInbound, type PhoneLinkPolicy } from '../server/phone-link-policy';

// Spec file 00 row 664 (AUD-00-245), slice F: inbound policy of the phone bridge. Direct messages need an allowed contact;
// a contact may be read-only (recorded, not relayed to an agent). Group messages need an allowed group; a group relays
// every message only when "every message" is on, otherwise only when the agent is mentioned; a read-only group records only.
const policy: PhoneLinkPolicy = {
  contacts: { '+15550001': { readOnly: false }, '+15550002': { readOnly: true } },
  groups: {
    'g-all': { everyMessage: true, readOnly: false },
    'g-mention': { everyMessage: false, readOnly: false },
    'g-ro': { everyMessage: true, readOnly: true },
  },
};

it('a direct message from an unknown contact is refused', () => {
  expect(decideInbound(policy, { sender: '+15559999' })).toEqual({ action: 'refuse', reason: 'contact not allowed' });
});

it('a direct message from an allowed contact is relayed; a read-only contact is recorded only', () => {
  expect(decideInbound(policy, { sender: '+15550001' }).action).toBe('relay');
  expect(decideInbound(policy, { sender: '+15550002' }).action).toBe('read-only');
});

it('a message from a group that is not allowed is refused', () => {
  expect(decideInbound(policy, { sender: '+15550001', group: 'g-other' })).toEqual({ action: 'refuse', reason: 'group not allowed' });
});

it('a group with every-message on relays; one without relays only when the agent is mentioned', () => {
  expect(decideInbound(policy, { sender: '+15550001', group: 'g-all' }).action).toBe('relay');
  expect(decideInbound(policy, { sender: '+15550001', group: 'g-mention' })).toEqual({ action: 'refuse', reason: 'not addressed to the agent' });
  expect(decideInbound(policy, { sender: '+15550001', group: 'g-mention', mentionsAgent: true }).action).toBe('relay');
});

it('a read-only group records every message and relays none', () => {
  expect(decideInbound(policy, { sender: '+15550001', group: 'g-ro', mentionsAgent: true }).action).toBe('read-only');
});
