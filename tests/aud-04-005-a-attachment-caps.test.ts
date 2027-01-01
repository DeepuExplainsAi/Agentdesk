import { it, expect } from 'vitest';
import { ATTACHMENT_CAPS, attachmentCountOk, fileBytesOk, submissionBytesOk, filenameOk, controlFrameOk, recipientsOk } from '../server/attachment-caps';

// AUD-04-005-A: attachment and peer transfer caps. Up to 10 attachments per sent message and 50 staged in a draft; names
// and media types up to 255 characters; paths up to 4096. A file is at most 104857600 bytes and a submission at most
// 262144000 bytes. A peer control frame is at most 2097152 bytes and a message has at most 32 recipients.
it('names the attachment caps', () => {
  expect(ATTACHMENT_CAPS).toEqual({
    perMessage: 10,
    draftStaged: 50,
    nameMax: 255,
    mediaTypeMax: 255,
    pathMax: 4_096,
    fileBytes: 104_857_600,
    submissionBytes: 262_144_000,
    controlFrameBytes: 2_097_152,
    recipients: 32,
  });
});

it('allows 10 attachments per message and 50 in a draft, and no more', () => {
  expect(attachmentCountOk(10, 'message')).toBe(true);
  expect(attachmentCountOk(11, 'message')).toBe(false);
  expect(attachmentCountOk(50, 'draft')).toBe(true);
  expect(attachmentCountOk(51, 'draft')).toBe(false);
});

it('caps one file at 104857600 bytes and a submission at 262144000 bytes', () => {
  expect(fileBytesOk(104_857_600)).toBe(true);
  expect(fileBytesOk(104_857_601)).toBe(false);
  expect(submissionBytesOk(262_144_000)).toBe(true);
  expect(submissionBytesOk(262_144_001)).toBe(false);
});

it('caps names at 255 characters and paths at 4096', () => {
  expect(filenameOk('a'.repeat(255))).toBe(true);
  expect(filenameOk('a'.repeat(256))).toBe(false);
  expect(filenameOk('a'.repeat(4096), 4096)).toBe(true);
  expect(filenameOk('a'.repeat(4097), 4096)).toBe(false);
});

it('caps control frames at 2097152 bytes and recipients at 32', () => {
  expect(controlFrameOk(2_097_152)).toBe(true);
  expect(controlFrameOk(2_097_153)).toBe(false);
  expect(recipientsOk(32)).toBe(true);
  expect(recipientsOk(33)).toBe(false);
});
