import type { Core } from './core';
import { PreferenceFile } from './preference-files';
// 0.96.7 delta (DLT-FEAT-05): automatic data retention. Pure policy: scheduling, validation,
// defaults, dry-run planning, checkpoint resume, and the side-thread pass (applySideThreadRetention).
// The schedule, the other data kinds and the Storage screen are still open.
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

// DLT-FEAT-05: one side-thread pass. Archives threads idle for archiveDays; deletes threads idle for deleteDays
// together with their messages. A thread with queued, held or running work is kept. Files: messages hold their
// attachments inline, so deleting the messages removes the content (there is no separate file to remove).
const LIVE_STATES = ['queued', 'held', 'running', 'sending'];
export function applySideThreadRetention(core: Core, policy: RetentionPolicy, now: number) {
  if (!policy.enabled || !policy.kinds.includes('side_threads')) return { archived: [] as string[], deleted: [] as string[], kept: 0 };
  const lastActivity = (conversationId: string) =>
    (core.store.db
      .prepare('SELECT MAX(created_at) AS t FROM messages WHERE conversation_id=?')
      .get(conversationId) as { t: number | null } | undefined)?.t ?? 0;
  const threads = core.store.all<any>('threads');
  const busy = new Set(
    core.store.all<any>('deliveries').filter((d) => LIVE_STATES.includes(d.status)).map((d) => d.conversationId),
  );
  const items = threads.map((t) => ({
    id: t.id as string,
    kind: 'side_threads',
    updatedAt: Math.max(t.createdAt || 0, lastActivity(t.id)),
  }));
  const plan = retentionPlan(items, now, policy);
  const archived: string[] = [];
  const deleted: string[] = [];
  let kept = plan.kept;
  for (const id of plan.archive) {
    if (busy.has(id)) {
      kept++;
      continue;
    }
    const t = core.store.get<any>('threads', id);
    if (!t || t.archived) continue;
    core.store.put('threads', { ...t, archived: true, archivedAt: now });
    archived.push(id);
  }
  for (const id of plan.delete) {
    if (busy.has(id)) {
      kept++;
      continue;
    }
    core.store.db.prepare('DELETE FROM messages WHERE conversation_id=?').run(id);
    core.store.remove('threads', id);
    deleted.push(id);
  }
  return { archived, deleted, kept };
}

// DLT-FEAT-05 (routine_workflow_history, workflow runs part): finished runs are archived after archiveDays and
// deleted after deleteDays, counted from creation. Running and approval runs are never touched.
const FINISHED_RUN_STATES = ['done', 'failed', 'stopped'];
export function applyWorkflowRunRetention(core: Core, policy: RetentionPolicy, now: number) {
  if (!policy.enabled || !policy.kinds.includes('routine_workflow_history'))
    return { archived: [] as string[], deleted: [] as string[], kept: 0 };
  const runs = core.store.all<any>('runs').filter((r) => FINISHED_RUN_STATES.includes(r.status));
  const plan = retentionPlan(
    runs.map((r) => ({ id: r.id as string, kind: 'routine_workflow_history', updatedAt: r.createdAt || 0 })),
    now,
    policy,
  );
  const archived: string[] = [];
  const deleted: string[] = [];
  for (const id of plan.archive) {
    const r = core.store.get<any>('runs', id);
    if (!r || r.archived) continue;
    core.store.put('runs', { ...r, archived: true, archivedAt: now });
    archived.push(id);
  }
  for (const id of plan.delete) {
    core.store.remove('runs', id);
    deleted.push(id);
  }
  return { archived, deleted, kept: plan.kept };
}

// DLT-FEAT-05 (routine_workflow_history, routine runs part): finished routine runs are archived after archiveDays and
// deleted after deleteDays, counted from the last update. Queued, running and needs-attention runs stay.
const FINISHED_ROUTINE_RUN_STATES = ['succeeded', 'failed', 'interrupted', 'cancelled'];

export function applyRoutineRunRetention(core: Core, policy: RetentionPolicy, now: number) {
  if (!policy.enabled || !policy.kinds.includes('routine_workflow_history'))
    return { archived: [] as string[], deleted: [] as string[], kept: 0 };
  const runs = core.store.all<any>('routineRuns').filter((r) => FINISHED_ROUTINE_RUN_STATES.includes(r.status));
  const plan = retentionPlan(
    runs.map((r) => ({ id: r.id as string, kind: 'routine_workflow_history', updatedAt: r.updatedAt || 0 })),
    now,
    policy,
  );
  const archived: string[] = [];
  const deleted: string[] = [];
  for (const id of plan.archive) {
    const r = core.store.get<any>('routineRuns', id);
    if (!r || r.archived) continue;
    core.store.put('routineRuns', { ...r, archived: true, archivedAt: now });
    archived.push(id);
  }
  for (const id of plan.delete) {
    core.store.remove('routineRuns', id);
    deleted.push(id);
  }
  return { archived, deleted, kept: plan.kept };
}

// DLT-FEAT-05: daily batched pass. First pass RETENTION_FIRST_PASS_MS after start, then every 24 hours.
// The policy is read from the data-retention preference file; the last pass time lives in the progress file.
export class RetentionScheduler {
  private timer?: ReturnType<typeof setInterval>;
  constructor(
    private readonly core: Core,
    private readonly dir: string,
    private readonly startedAt: number,
  ) {}

  policy(): RetentionPolicy {
    const saved = new PreferenceFile(this.dir, 'data-retention').read() as Partial<RetentionPolicy>;
    const base = defaultRetentionPolicy();
    return {
      enabled: saved.enabled === true,
      kinds: Array.isArray(saved.kinds) ? saved.kinds.filter((k) => (RETENTION_KINDS as readonly string[]).includes(k)) : base.kinds,
      archiveDays: validateRetentionDays(saved.archiveDays as number) ? (saved.archiveDays as number) : base.archiveDays,
      deleteDays: validateRetentionDays(saved.deleteDays as number) ? (saved.deleteDays as number) : base.deleteDays,
      deleteFiles: saved.deleteFiles === true,
    };
  }

  /** Runs the pass when it is due. Returns the pass result, or null when nothing ran. */
  tick(now: number) {
    const policy = this.policy();
    if (!policy.enabled) return null;
    const progress = new PreferenceFile(this.dir, 'data-retention-progress');
    const lastPassAt = progress.read().lastPassAt as number | undefined;
    if (now < nextRetentionPassAt(this.startedAt, lastPassAt)) return null;
    const threads = applySideThreadRetention(this.core, policy, now);
    const runs = applyWorkflowRunRetention(this.core, policy, now);
    const routines = applyRoutineRunRetention(this.core, policy, now);
    progress.write({ lastPassAt: now });
    return { threads, runs, routines };
  }

  start(checkEveryMs = 60_000) {
    this.timer = setInterval(() => this.tick(Date.now()), checkEveryMs);
    this.timer.unref?.();
    return this;
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }
}
