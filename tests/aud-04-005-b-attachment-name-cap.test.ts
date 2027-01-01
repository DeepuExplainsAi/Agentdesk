// AUD-04-005-B: the sent-message contract accepts a filename up to 255 characters (the spec's limit, and the
// attachment cap module's nameMax), and refuses 256. The contract had 200, which was below the spec.
import { expect, it } from 'vitest';
import { commandSchemas } from '../shared/contracts';
import { ATTACHMENT_CAPS } from '../server/attachment-caps';

const attachment = (name: string) => ({
  name,
  size: 3,
  content: 'data:text/plain;base64,YWJj',
});

const send = (name: string) =>
  commandSchemas['message.send'].safeParse({
    agentId: 'agent-1',
    clientMessageId: 'client-1',
    text: 'hello',
    attachments: [attachment(name)],
  });

it('the attachment name cap matches the spec value', () => {
  expect(ATTACHMENT_CAPS.nameMax).toBe(255);
});

it('a 255-character filename is accepted by the sent-message contract', () => {
  expect(send('a'.repeat(251) + '.txt').success).toBe(true);
});

it('a 256-character filename is refused by the sent-message contract', () => {
  expect(send('a'.repeat(252) + '.txt').success).toBe(false);
});
