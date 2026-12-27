import { it, expect } from 'vitest';
import { commandSchemas, attachmentSubmissionOk, ATTACHMENT_FILE_MAX_BYTES, ATTACHMENT_SUBMISSION_MAX_BYTES } from '../shared/contracts';

// 0.96.7 delta (DLT-COR-02): message attachment caps are unchanged at 104,857,600 bytes per file
// and 262,144,000 bytes per submission (spec 04, section 1.2). Up to 10 attachments per message.
const send = (commandSchemas as any)['message.send'];
const base = { agentId: 'a1', clientMessageId: 'm1', text: 'hi' };
const file = (bytes: number, name = 'f.bin') => ({
  name,
  size: bytes,
  content: `data:application/octet-stream;base64,${'A'.repeat(Math.ceil(bytes / 3) * 4)}`,
});

it('keeps the per-file and per-submission constants at the spec values', () => {
  expect(ATTACHMENT_FILE_MAX_BYTES).toBe(104_857_600);
  expect(ATTACHMENT_SUBMISSION_MAX_BYTES).toBe(262_144_000);
});

it('accepts a 1.5 MB file (above the old 1,000,000-byte limit) inside the 100 MB file cap', () => {
  expect(send.safeParse({ ...base, attachments: [file(1_500_000)] }).success).toBe(true);
});

it('refuses a file one byte over 104,857,600', () => {
  expect(send.safeParse({ ...base, attachments: [{ ...file(1), size: 104_857_601 }] }).success).toBe(false);
});

it('accepts a submission of exactly 262,144,000 bytes and refuses one byte more', () => {
  expect(attachmentSubmissionOk([104_857_600, 104_857_600, 52_428_800])).toBe(true);
  expect(attachmentSubmissionOk([104_857_600, 104_857_600, 52_428_801])).toBe(false);
});
