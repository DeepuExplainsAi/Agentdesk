// Spec file 00, row 253: pure matching of an incoming event (email, chat, repository) against a trigger.
// A trigger matches only its own kind, and every filter field it sets must equal the event field.

export const EVENT_KINDS = ['email', 'chat', 'repository'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export type TriggerMatch = {
  sender?: string;
  channel?: string;
  repository?: string;
  branch?: string;
};

export type IncomingEvent = {
  id: string;
  kind: EventKind;
  sender?: string;
  channel?: string;
  repository?: string;
  branch?: string;
};

export function matchTriggerEvent(
  trigger: { kind: string; match?: TriggerMatch },
  event: IncomingEvent,
): boolean {
  if (trigger.kind !== event.kind) return false;
  const filter = trigger.match ?? {};
  return (Object.keys(filter) as (keyof TriggerMatch)[]).every(
    (field) => filter[field] === undefined || filter[field] === event[field],
  );
}
