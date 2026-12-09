import type { DatabaseSync } from 'node:sqlite';
import type { Identity } from './auth';
import { PublicError } from './public-error';
import { recordAudit } from './audit';

/**
 * Returns one attachment's bytes for download. Every attempt writes one audit record: allowed when
 * the file is sent, denied when it is unavailable. The record names the message and index, not the
 * file content.
 */
export function downloadAttachment(input: {
  db: DatabaseSync;
  actor: Identity;
  find: (messageId: string) => any;
  messageId: string;
  index: number;
}): { name: string; bytes: Buffer } {
  const target = `${input.messageId}#${input.index}`;
  const message = input.find(input.messageId);
  const file = message?.attachments?.[input.index];
  const match = file && !message?.deletedAt ? /^data:[^;]*;base64,(.*)$/.exec(file.content) : null;
  if (!file || !match) {
    recordAudit(input.db, {
      actor: input.actor.id,
      surface: 'files',
      action: 'file.read',
      target,
      decision: 'denied',
      outcome: 'File unavailable',
    });
    throw new PublicError(
      'File unavailable: this file is no longer available (it was deleted or its upload did not finish). Ask the sender to attach it again.',
    );
  }
  const bytes = Buffer.from(match[1], 'base64');
  recordAudit(input.db, {
    actor: input.actor.id,
    surface: 'files',
    action: 'file.read',
    target,
    decision: 'allowed',
    outcome: 'sent',
    args: { name: file.name, bytes: bytes.length },
  });
  return { name: file.name, bytes };
}
