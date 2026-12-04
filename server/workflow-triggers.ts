import { createHash, randomBytes } from 'node:crypto';
import { CronExpressionParser } from 'cron-parser';
import { z } from 'zod';
import type { Core } from './core';
import { PublicError, publicMessage } from './public-error';
import { WindowLimit } from './api-security';
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
type Trigger = {
  id: string;
  workflowId: string;
  kind: 'webhook' | 'schedule';
  enabled: boolean;
  cron: string;
  timezone: string;
  nextRun?: number;
  secretHash?: string;
  lastError?: string;
};
export class WorkflowTriggers {
  private busy = false;
  private timer: ReturnType<typeof setInterval>;
  private quota = new WindowLimit(60);
  constructor(readonly core: Core) {
    core.handlers.set('workflow.triggers', () =>
      core.store.all<Trigger>('workflowTriggers').map(({ secretHash, ...r }) => r),
    );
    core.handlers.set('workflow.trigger', ({ id, kind, enabled, cron, timezone }) => {
      core.require('workflows', id);
      const key = id + '-' + kind,
        old = core.store.get<Trigger>('workflowTriggers', key);
      let nextRun: number | undefined;
      try {
        if (kind === 'schedule')
          nextRun = CronExpressionParser.parse(cron, { tz: timezone }).next().getTime();
      } catch {
        throw new PublicError('Invalid workflow cron or timezone');
      }
      const secret = kind === 'webhook' && enabled ? randomBytes(32).toString('hex') : undefined;
      const row: Trigger = {
        id: key,
        workflowId: id,
        kind,
        enabled,
        cron,
        timezone,
        nextRun,
        secretHash: secret ? digest(secret) : old?.secretHash,
      };
      core.store.put('workflowTriggers', row);
      return {
        id: key,
        kind,
        enabled,
        nextRun,
        ...(secret ? { secret, path: '/hooks/' + key } : {}),
      };
    });
    this.timer = setInterval(() => void this.tick(), 1000);
    this.timer.unref();
  }
  async webhook(id: string, token: string, input: unknown) {
    if (!this.quota.take()) throw new PublicError('Webhook rate limit reached');
    const row = this.core.store.get<Trigger>('workflowTriggers', id);
    if (
      !row?.enabled ||
      row.kind !== 'webhook' ||
      !token ||
      !row.secretHash ||
      digest(token) !== row.secretHash
    )
      throw new PublicError('Webhook credential invalid');
    const { requestId } = z
      .object({ requestId: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/) })
      .strict()
      .parse(input);
    return this.core.execute('workflow.run', {
      id: row.workflowId,
      requestId: 'hook-' + requestId,
    });
  }
  async tick(now = Date.now()) {
    if (this.busy) return;
    this.busy = true;
    try {
      for (const row of this.core.store.all<Trigger>('workflowTriggers')) {
        if (!row.enabled || row.kind !== 'schedule' || !row.nextRun || row.nextRun > now) continue;
        const occurrence = row.nextRun;
        try {
          const nextRun = CronExpressionParser.parse(row.cron, {
            currentDate: now,
            tz: row.timezone,
          })
            .next()
            .getTime();
          this.core.store.put('workflowTriggers', { ...row, nextRun });
          await this.core.execute('workflow.run', {
            id: row.workflowId,
            requestId: 'schedule-' + occurrence,
          });
        } catch (e) {
          this.core.store.put('workflowTriggers', {
            ...this.core.store.get<Trigger>('workflowTriggers', row.id)!,
            lastError: publicMessage(e),
          });
        }
      }
    } finally {
      this.busy = false;
    }
  }
  close() {
    clearInterval(this.timer);
  }
}
