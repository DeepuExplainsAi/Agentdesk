import { randomBytes, createHash } from 'node:crypto';
import { uid, type Core } from './core';
import { WindowLimit } from './api-security';
import { PublicError } from './public-error';
const hash = (v: string) => createHash('sha256').update(v).digest('hex');
const esc = (v: string) =>
  v
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n')
    .replaceAll(',', '\\,')
    .replaceAll(';', '\\;')
    .replaceAll('\r', '');
export class RoutineDepth {
  quota = new WindowLimit(60);
  constructor(readonly core: Core) {
    core.handlers.set('routine.options', ({ id, quiet, token }) => {
      core.require('routines', id);
      const old = core.store.get<any>('routineOptions', id) || { id };
      const key = token ? randomBytes(32).toString('hex') : undefined;
      const row = {
        ...old,
        ...(quiet !== undefined ? { quiet } : {}),
        ...(key ? { secretHash: hash(key) } : {}),
      };
      core.store.put('routineOptions', row);
      return {
        id,
        quiet: row.quiet,
        ...(key
          ? {
              token: key,
              calendarPath: `/feeds/routines/${id}/${key}.ics`,
              webhookPath: `/routine-hooks/${id}`,
            }
          : {}),
      };
    });
    core.handlers.set('routine.retry', ({ id }) => {
      const result = core.require<any>('routineResults', id);
      if (!result.deliveryId) return core.execute('routine.run', { id, requestId: uid('retry') });
      const d = core.getDelivery(result.deliveryId);
      if (d.status !== 'error' && d.status !== 'stopped')
        throw new PublicError('Only failed/stopped routines can retry');
      return core.execute('routine.run', { id, requestId: uid('retry') });
    });
  }
  valid(id: string, token: string) {
    if (!this.quota.take()) throw new PublicError('Routine token rate limit');
    const row = this.core.store.get<any>('routineOptions', id);
    if (!token || row?.secretHash !== hash(token)) throw new PublicError('Invalid routine token');
    return this.core.require<any>('routines', id);
  }
  calendar(id: string, token: string) {
    const r = this.valid(id, token);
    const dt = new Date(r.nextRun)
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '');
    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//AgentDesk//Local routines//EN',
      'BEGIN:VEVENT',
      `UID:${esc(r.id)}@agentdesk`,
      `DTSTAMP:${dt}`,
      `DTSTART:${dt}`,
      `SUMMARY:${esc(r.name)}`,
      `DESCRIPTION:${esc(r.prompt.slice(0, 1000))}`,
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n');
  }
  async webhook(id: string, token: string, requestId: string) {
    this.valid(id, token);
    if (!/^[\w-]{1,80}$/.test(requestId)) throw new PublicError('Provide bounded requestId');
    return this.core.execute('routine.run', { id, requestId: `hook-${requestId}` });
  }
  complete(d: any, text: string) {
    const id = d.routineId;
    if (!id) return;
    const options = this.core.store.get<any>('routineOptions', id);
    const previous = this.core.store.get<any>('routineResults', id);
    const digest = hash(text);
    this.core.delivery({
      ...d,
      quietPending: false,
      quiet: !!options?.quiet && previous?.digest === digest && d.status === 'complete',
      suppressNotification:
        !!options?.quiet && previous?.digest === digest && d.status === 'complete',
    });
    this.core.store.put('routineResults', {
      id,
      deliveryId: d.id,
      status: d.status,
      changed: previous?.digest !== digest,
      digest,
      notice:
        d.status === 'error'
          ? 'Routine failed; retry available'
          : options?.quiet && previous?.digest === digest
            ? ''
            : text.slice(0, 140),
      createdAt: Date.now(),
    });
  }
}
