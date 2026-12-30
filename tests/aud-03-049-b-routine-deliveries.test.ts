import { describe, it, expect } from 'vitest';
import { DELIVERY_SCHEMA, DELIVERY_STATUSES, DESTINATION_SCHEMA } from '../server/routine-delivery-schema';

// Spec file 03 row 049: delivery status is one of Pending, Sending, Sent, Failed, Uncertain, Quiet; attempts >= 0;
// destinations keyed by routine id.
const delivery = { runId: 'run-1', status: 'Pending', attempts: 0, bodyText: 'hello' };

describe('AUD-03-049-B routine result destinations and deliveries', () => {
  it('lists the six delivery statuses', () => {
    expect([...DELIVERY_STATUSES]).toEqual(['Pending', 'Sending', 'Sent', 'Failed', 'Uncertain', 'Quiet']);
  });

  it('accepts a valid delivery and refuses an unknown status', () => {
    expect(DELIVERY_SCHEMA.safeParse(delivery).success).toBe(true);
    expect(DELIVERY_SCHEMA.safeParse({ ...delivery, status: 'Lost' }).success).toBe(false);
  });

  it('keeps attempts at zero or more', () => {
    expect(DELIVERY_SCHEMA.safeParse({ ...delivery, attempts: -1 }).success).toBe(false);
  });

  it('requires a routine id and a platform on a destination', () => {
    expect(DESTINATION_SCHEMA.safeParse({ routineId: 'r1', platform: 'email' }).success).toBe(true);
    expect(DESTINATION_SCHEMA.safeParse({ routineId: '', platform: 'email' }).success).toBe(false);
  });
});
