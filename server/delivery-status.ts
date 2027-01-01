// Mailbox delivery status set and transition rules (spec file 03, "Mailbox Delivery Status").
// Ingestion enters queued. The drain scheduler lock moves queued to starting. A provider session accepting
// the turn moves starting to running. The four settled states are permanent.

export const DELIVERY_STATUSES = ['queued', 'starting', 'running', 'completed', 'failed', 'interrupted', 'cancelled'] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

const SETTLED: ReadonlySet<DeliveryStatus> = new Set(['completed', 'failed', 'interrupted', 'cancelled']);

const NEXT: Readonly<Record<DeliveryStatus, readonly DeliveryStatus[]>> = {
  queued: ['starting', 'cancelled', 'interrupted'],
  starting: ['running', 'failed', 'interrupted', 'cancelled'],
  running: ['completed', 'failed', 'interrupted', 'cancelled'],
  completed: [],
  failed: [],
  interrupted: [],
  cancelled: [],
};

function isStatus(value: string): value is DeliveryStatus {
  return (DELIVERY_STATUSES as readonly string[]).includes(value);
}

export function isSettledDelivery(status: DeliveryStatus): boolean {
  return SETTLED.has(status);
}

export function canTransitionDelivery(from: DeliveryStatus, to: DeliveryStatus): boolean {
  if (!isStatus(from) || !isStatus(to)) return false;
  return NEXT[from].includes(to);
}

export function transitionDelivery(from: DeliveryStatus, to: DeliveryStatus): DeliveryStatus {
  if (!isStatus(from)) throw new Error(`unknown delivery status: ${String(from)}`);
  if (!canTransitionDelivery(from, to)) throw new Error(`delivery cannot move from ${from} to ${to}`);
  return to;
}
