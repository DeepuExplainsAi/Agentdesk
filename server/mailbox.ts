// Spec file 01, section 7.1: durable mailbox. Messages and per-recipient deliveries are stored in the workspace
// database (Store) in one transaction. Idempotency key, 10 attachments, 24 h draft purge, 10 min edit lock.
import { randomUUID } from 'node:crypto';
import type { Store } from './db';

export const MAX_ATTACHMENTS = 10;
export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
export const EDIT_LOCK_MS = 10 * 60 * 1000;

const MESSAGES = 'mailbox-messages';
const DELIVERIES = 'mailbox-deliveries';

export type MailMessage = {
  id: string;
  key: string;
  body: string;
  attachments: string[];
  draft: boolean;
  createdAt: number;
};

export type Delivery = {
  id: string;
  messageId: string;
  recipient: string;
  body: string;
  status: 'queued' | 'claimed';
  lane: string | null;
  createdAt: number;
  lockedUntil: number;
};

export class Mailbox {
  constructor(private readonly store: Store) {}

  post(input: {
    key: string;
    body: string;
    recipients: string[];
    attachments: string[];
    draft?: boolean;
    now: number;
  }): MailMessage {
    if (input.attachments.length > MAX_ATTACHMENTS) throw new Error(`A message takes at most ${MAX_ATTACHMENTS} attachments`);
    return this.store.transaction(() => {
      const existing = this.all<MailMessage>(MESSAGES).find((m) => m.key === input.key);
      if (existing) return existing;
      const message: MailMessage = {
        id: randomUUID(),
        key: input.key,
        body: input.body,
        attachments: input.attachments,
        draft: input.draft === true,
        createdAt: input.now,
      };
      this.store.put(MESSAGES, message);
      if (!message.draft)
        for (const recipient of input.recipients)
          this.store.put<Delivery>(DELIVERIES, {
            id: randomUUID(),
            messageId: message.id,
            recipient,
            body: message.body,
            status: 'queued',
            lane: null,
            createdAt: input.now,
            lockedUntil: 0,
          });
      return message;
    });
  }

  deliveriesFor(recipient: string): Delivery[] {
    return this.all<Delivery>(DELIVERIES)
      .filter((d) => d.recipient === recipient)
      .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  }

  claimHead(recipient: string, lane: string): Delivery | null {
    const head = this.deliveriesFor(recipient).find((d) => d.status === 'queued');
    if (!head) return null;
    const claimed: Delivery = { ...head, status: 'claimed', lane };
    this.store.put(DELIVERIES, claimed);
    return claimed;
  }

  lockForEdit(deliveryId: string, now: number) {
    const d = this.store.get<Delivery>(DELIVERIES, deliveryId);
    if (!d) throw new Error('Delivery not found');
    this.store.put(DELIVERIES, { ...d, lockedUntil: now + EDIT_LOCK_MS });
  }

  editLocked(deliveryId: string, now: number): boolean {
    const d = this.store.get<Delivery>(DELIVERIES, deliveryId);
    return !!d && now < d.lockedUntil;
  }

  sweepDrafts(now: number): number {
    const stale = this.all<MailMessage>(MESSAGES).filter((m) => m.draft && now - m.createdAt > DRAFT_TTL_MS);
    for (const m of stale) this.store.remove(MESSAGES, m.id);
    return stale.length;
  }

  hasKey(key: string): boolean {
    return this.all<MailMessage>(MESSAGES).some((m) => m.key === key);
  }

  private all<T extends { id: string }>(collection: string): T[] {
    return this.store.all<T>(collection);
  }
}
