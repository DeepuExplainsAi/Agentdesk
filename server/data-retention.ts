// 0.96.7 delta (DLT-FEAT-05): automatic data retention. Pure policy: scheduling, validation,
// defaults, dry-run planning and checkpoint resume. The runner and Storage screen are separate rows.
export const RETENTION_FIRST_PASS_MS = 300_000;
export const RETENTION_INTERVAL_MS = 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const RETENTION_KINDS = [
  'main_chats',
  'channel_chats',
  'side_threads',
  'automatic_memories',
  'routine_workflow_history',
] as const;
export type RetentionKind = (typeof RETENTION_KINDS)[number];

export interface RetentionPolicy {
  enabled: boolean;
  kinds: RetentionKind[];
  archiveDays: number;
  deleteDays: number;
  deleteFiles: boolean;
}

export function nextRetentionPassAt(startedAt: number, lastPassAt: number | undefined) {
  return lastPassAt === undefined ? startedAt + RETENTION_FIRST_PASS_MS : lastPassAt + RETENTION_INTERVAL_MS;
}

export function validateRetentionDays(days: number) {
  return Number.isInteger(days) && days >= 1 && days <= 3650;
}

export function defaultRetentionPolicy(): RetentionPolicy {
  return { enabled: false, kinds: ['side_threads'], archiveDays: 14, deleteDays: 30, deleteFiles: false };
}

export function retentionPlan(
  items: { id: string; kind: string; updatedAt: number }[],
  now: number,
  policy: RetentionPolicy,
) {
  const archive: string[] = [];
  const del: string[] = [];
  let kept = 0;
  for (const item of items) {
    if (!policy.kinds.includes(item.kind as RetentionKind)) continue;
    const ageDays = (now - item.updatedAt) / DAY_MS;
    if (ageDays >= policy.deleteDays) del.push(item.id);
    else if (ageDays >= policy.archiveDays) archive.push(item.id);
    else kept++;
  }
  return { archive, delete: del, kept };
}

export function resumeRetentionPass<T extends { id: string }>(items: T[], checkpointId: string | undefined) {
  const sorted = [...items].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (checkpointId === undefined) return sorted;
  return sorted.filter((item) => item.id > checkpointId);
}
