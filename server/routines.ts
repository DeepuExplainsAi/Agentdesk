import { createHash } from 'node:crypto';
import { commandSchemas } from '../shared/contracts';
import { PublicError } from './public-error';
import { CronExpressionParser } from 'cron-parser';
import type { Core } from './core';
import { uid } from './core';
import { timerSleepMs } from './routine-timer';
import { triggerStart, runStateForDelivery, advanceRunState, type RunState } from './routine-run-status';
import type { Routine } from '../shared/types';
export function nextOccurrence(
  r: Pick<Routine, 'kind' | 'time' | 'cron' | 'timezone'> & { startAt?: number },
  after = Date.now(),
): number {
  try {
    new Intl.DateTimeFormat('en', { timeZone: r.timezone });
  } catch {
    throw new PublicError('Choose a valid IANA timezone');
  }
  if (r.kind === 'once') {
    if (!r.startAt || r.startAt <= after)
      throw new PublicError('Choose a future date for a one-time routine');
    return r.startAt;
  }
  const [hour, minute] = r.time.split(':').map(Number);
  const date = new Date(r.startAt || after);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: r.timezone,
    weekday: 'short',
    day: 'numeric',
    month: 'numeric',
  }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value || '1';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(part('weekday'));
  const expressions: Record<string, string> = {
    hourly: `${minute} * * * *`,
    daily: `${minute} ${hour} * * *`,
    weekly: `${minute} ${hour} * * ${weekday}`,
    monthly: `${minute} ${hour} ${part('day')} * *`,
    yearly: `${minute} ${hour} ${part('day')} ${part('month')} *`,
    cron: r.cron,
  };
  try {
    return CronExpressionParser.parse(expressions[r.kind], { currentDate: after, tz: r.timezone })
      .next()
      .getTime();
  } catch {
    throw new PublicError('This cron schedule is invalid or has no upcoming run');
  }
}
/** Agent tool requests use deterministic IDs and atomic save/run-now persistence. */
export function scheduleAgentTask(core: Core, agentId: string, raw: unknown, requestId: string) {
  const input = commandSchemas['routine.save'].parse({
    ...(raw as object),
    agentId,
    kind: 'cron',
    time: '00:00',
    startAt: Date.now(),
    enabled: true,
  });
  core.require('agents', agentId);
  const id = 'routine-' + createHash('sha256').update(requestId).digest('hex');
  const previous = core.store.get<Routine>('routines', id);
  if (
    previous &&
    ['agentId', 'name', 'prompt', 'cron', 'timezone'].some(
      (key) => previous[key as keyof Routine] !== input[key as keyof typeof input],
    )
  )
    throw new PublicError('Schedule request already used for different content');
  const routine: Routine = previous || {
    ...input,
    id,
    nextRun: nextOccurrence(input),
    createdAt: Date.now(),
  };
  const delivery = core.store.transaction(() => {
    core.store.put('routines', routine);
    const turn = core.enqueue({
      agentId,
      text: routine.prompt,
      clientMessageId: 'run-' + id,
      sender: 'routine',
      routineId: id,
    });
    core.store.put('routines', { ...routine, lastRun: Date.now() });
    return turn;
  });
  return {
    id: routine.id,
    name: routine.name,
    cron: routine.cron,
    timezone: routine.timezone,
    nextRun: routine.nextRun,
    runNowDeliveryId: delivery.id,
  };
}
/** AUD-04-006-A: up to 64 routines per agent. A new routine past the cap is refused, not evicted. */
export const ROUTINES_PER_AGENT_CAP = 64;

export class Routines {
  timer?: ReturnType<typeof setTimeout>;
  /** AUD-03-117-C: each open routine run follows the state of its delivery. Terminal runs are not revisited. */
  private syncRuns = () => {
    const open = this.core.store.all<any>('routineRuns').filter((r) => !['succeeded', 'failed', 'interrupted', 'cancelled'].includes(r.status));
    if (!open.length) return;
    const deliveries = new Map(this.core.snapshot().deliveries.map((d: any) => [d.id, d.status as string]));
    for (const run of open) {
      const target = deliveries.has(run.deliveryId) ? runStateForDelivery(deliveries.get(run.deliveryId)!) : null;
      if (!target || target === run.status) continue;
      const next = advanceRunState(run.status as RunState, target);
      if (next) this.core.store.put('routineRuns', { ...run, status: next, updatedAt: Date.now() });
    }
  };
  constructor(readonly core: Core) {
    for (const row of core.store.all<any>('lessonRuns'))
      if (row.status === 'running') core.store.put('lessonRuns', { ...row, status: 'interrupted' });
    core.events.on('change', this.syncRuns);
    core.handlers.set('routine.save', (input) => {
      core.require('agents', input.agentId);
      const old = input.id ? core.require<Routine>('routines', input.id) : undefined;
      if (!old && core.store.all<Routine>('routines').filter((r) => r.agentId === input.agentId).length >= ROUTINES_PER_AGENT_CAP)
        throw new PublicError(`Routine limit of ${ROUTINES_PER_AGENT_CAP} per agent reached; delete one before adding another`);
      const nextRun = nextOccurrence(input);
      const saved = core.store.put('routines', {
        ...old,
        ...input,
        id: old?.id || uid('routine'),
        createdAt: old?.createdAt || Date.now(),
        nextRun,
      });
      this.rearm();
      return saved;
    });
    core.handlers.set('routine.toggle', ({ id, enabled }) => {
      const r = core.require<Routine>('routines', id);
      const toggled = core.store.put('routines', {
        ...r,
        enabled,
        nextRun: enabled ? nextOccurrence(r) : r.nextRun,
      });
      this.rearm();
      return toggled;
    });
    core.handlers.set('routine.delete', ({ id }) => {
      core.require('routines', id);
      core.store.remove('routines', id);
      return { ok: true };
    });
    core.handlers.set('routine.run', ({ id, requestId }) => {
      const r = core.require<Routine>('routines', id);
      if ((r as any).browserLessonId) return this.replay(r);
      const d = core.enqueue({
        agentId: r.agentId,
        text: r.prompt,
        clientMessageId: requestId,
        sender: 'routine',
        routineId: r.id,
      });
      core.store.put('routineRuns', { id: d.id, routineId: r.id, deliveryId: d.id, status: triggerStart('manual'), updatedAt: Date.now() });
      core.store.put('routines', { ...r, lastRun: Date.now() });
      return d;
    });
    this.scheduleTick();
  }
  /** AUD-01-088: sleeps until the earliest enabled routine is due, clamped to 2 s to 60 s; re-armed on every save. */
  private scheduleTick() {
    const due = this.core.store
      .all<Routine>('routines')
      .filter((r) => r.enabled && typeof r.nextRun === 'number')
      .map((r) => r.nextRun);
    const wait = timerSleepMs(due.length ? Math.min(...due) : null, Date.now());
    this.timer = setTimeout(() => {
      try {
        this.tick();
      } finally {
        this.scheduleTick();
      }
    }, wait);
    this.timer.unref();
  }
  private rearm() {
    clearTimeout(this.timer);
    this.scheduleTick();
  }
  async replay(r: Routine) {
    const key = 'lesson-' + r.id;
    if (this.core.store.get<any>('lessonRuns', key)?.status === 'running')
      throw new PublicError('Lesson already running');
    this.core.store.put('lessonRuns', { id: key, status: 'running', at: Date.now() });
    let tab: any;
    try {
      const lesson = this.core.require<any>('browserLessons', (r as any).browserLessonId);
      tab = await this.core.execute('browser.open', { agentId: r.agentId, url: lesson.url });
      const result = await this.core.execute('browser.replay', { id: lesson.id, tabId: tab.id });
      return this.core.store.put('lessonRuns', {
        id: key,
        status: 'complete',
        result,
        at: Date.now(),
      });
    } catch (e) {
      this.core.store.put('lessonRuns', { id: key, status: 'error', at: Date.now() });
      throw e;
    } finally {
      if (tab) await this.core.execute('browser.close', { id: tab.id });
      this.core.changed();
    }
  }
  tick(now = Date.now()) {
    for (const candidate of this.core.store.all<Routine>('routines')) {
      if (!candidate.enabled || candidate.nextRun > now) continue;
      const r = this.core.store.get<Routine>('routines', candidate.id);
      if (!r?.enabled) continue;
      // 0.96.7 delta (DLT-ADD-04): a due run past the routine's end time is not started; the routine stops.
      if ((r as any).endsAt !== undefined && r.nextRun > (r as any).endsAt) {
        this.core.store.put('routines', { ...r, enabled: false });
        continue;
      }
      if ((r as any).browserLessonId) {
        this.core.store.put('routines', {
          ...r,
          enabled: r.kind !== 'once',
          nextRun: r.kind === 'once' ? r.nextRun : nextOccurrence(r, now),
          lastRun: now,
        });
        void this.replay(r).catch(() => {});
        continue;
      }
      try {
        this.core.store.transaction(() => {
          this.core.store.put('routines', {
            ...r,
            enabled: r.kind !== 'once',
            nextRun: r.kind === 'once' ? r.nextRun : nextOccurrence(r, now),
            lastRun: now,
          });
          this.core.enqueue({
            agentId: r.agentId,
            text: r.prompt,
            clientMessageId: `${r.id}-${r.nextRun}`,
            sender: 'routine',
            routineId: r.id,
          });
        });
        this.core.changed();
      } catch {
        this.core.store.put('routines', { ...r, enabled: false });
        this.core.store.put('routineResults', {
          id: r.id,
          status: 'error',
          notice: 'Routine scheduling failed; check schedule and retry',
          createdAt: Date.now(),
        });
        this.core.changed();
      }
    }
  }
  close() {
    this.core.events.off('change', this.syncRuns);
    clearTimeout(this.timer);
  }
}
