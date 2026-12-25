import { createHash, randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { RepositoryLoopGuard } from './repo-loop-guard';
import { Secrets } from './secrets';
import { CronExpressionParser } from 'cron-parser';
import { z } from 'zod';
import type { Core } from './core';
import { PublicError, publicMessage } from './public-error';
import { WindowLimit } from './api-security';
import { matchTriggerEvent, type IncomingEvent, type TriggerMatch } from '../shared/workflow-event';
import { chatEvent, emailEvent, repositoryEvent } from '../shared/workflow-event-adapters';
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
type Trigger = {
  id: string;
  workflowId: string;
  kind: 'webhook' | 'schedule' | 'email' | 'chat' | 'repository';
  match?: TriggerMatch;
  enabled: boolean;
  cron: string;
  timezone: string;
  nextRun?: number;
  secretHash?: string;
  lastError?: string;
};
export class WorkflowTriggers {
  private repoGuard = new RepositoryLoopGuard();
  private busy = false;
  private pendingHooks = new Map<string, { bodyHash: string; promise: Promise<any> }>();
  private timer: ReturnType<typeof setInterval>;
  private quota = new WindowLimit(60);
  readonly secrets: Secrets;
  constructor(
    readonly core: Core,
    secrets?: Secrets,
  ) {
    this.secrets = secrets || new Secrets(core.store);
    core.handlers.set('workflow.triggers', () =>
      core.store.all<Trigger>('workflowTriggers').map(({ secretHash, ...r }) => r),
    );
    core.handlers.set('workflow.trigger', ({ id, kind, enabled, cron, timezone, match }) => {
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
        ...(match ? { match } : {}),
      };
      if (secret) this.secrets.set('workflow-hook-' + key, secret);
      if (!enabled && kind === 'webhook') this.secrets.remove('workflow-hook-' + key);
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
  async signedWebhook(
    id: string,
    timestamp: string,
    deliveryId: string,
    signature: string,
    body: Buffer,
    now = Date.now(),
  ) {
    if (
      body.length > 16384 ||
      !/^[0-9]{10,13}$/.test(timestamp) ||
      !/^[a-zA-Z0-9-]{1,80}$/.test(deliveryId)
    )
      throw new PublicError('Webhook envelope refused');
    const at = Number(timestamp) * (timestamp.length === 10 ? 1000 : 1);
    if (Math.abs(now - at) > 300000) throw new PublicError('Webhook timestamp expired');
    const secret = this.secrets.get('workflow-hook-' + id);
    if (!secret) throw new PublicError('Webhook disabled');
    const expected = createHmac('sha256', secret)
      .update(timestamp + '.' + deliveryId + '.')
      .update(body)
      .digest();
    const supplied = Buffer.from(signature.replace(/^sha256=/, ''), 'hex');
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
      throw new PublicError('Webhook signature invalid');
    let value: unknown;
    try {
      value = JSON.parse(body.toString('utf8'));
    } catch {
      throw new PublicError('Webhook JSON required');
    }
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new PublicError('Webhook JSON object required');
    const key = digest(id + ':' + deliveryId),
      previous = this.core.store.get<any>('workflowHookReceipts', key);
    if (previous) {
      if (previous.bodyHash !== digest(body.toString('base64')))
        throw new PublicError('Webhook delivery id already used with different body');
      return this.core.require('runs', previous.runId);
    }
    const bodyHash = digest(body.toString('base64')),
      pending = this.pendingHooks.get(key);
    if (pending) {
      if (pending.bodyHash !== bodyHash)
        throw new PublicError('Webhook delivery id already used with different body');
      return pending.promise;
    }
    const promise = this.webhook(id, secret, { requestId: deliveryId }).then((run) => {
      this.core.store.put('workflowHookReceipts', { id: key, runId: run.id, at: now, bodyHash });
      return run;
    });
    this.pendingHooks.set(key, { bodyHash, promise });
    try {
      return await promise;
    } finally {
      this.pendingHooks.delete(key);
    }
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
    if (this.core.require<{ paused: boolean }>('workflows', row.workflowId).paused)
      throw new PublicError('Workflow is paused');
    const { requestId } = z
      .object({ requestId: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/) })
      .strict()
      .parse(input);
    return this.core.execute('workflow.run', {
      id: row.workflowId,
      requestId: 'hook-' + requestId,
    });
  }
  /** Spec file 00, row 253: a matched email, chat or repository event runs the workflow once per event id. */
  async event(triggerId: string, event: IncomingEvent) {
    const row = this.core.store.get<Trigger>('workflowTriggers', triggerId);
    if (!row || !['email', 'chat', 'repository'].includes(row.kind))
      throw new PublicError('Trigger not found');
    if (!row.enabled) throw new PublicError('Trigger disabled');
    if (!matchTriggerEvent(row, event)) return null;
    if (event.kind === 'repository') {
      // AUD-01-091: a repository run is capped per branch, and events the bot caused are suppressed.
      const target = `${event.repository ?? ''}#${event.branch ?? ''}`;
      const now = Date.now();
      if (this.repoGuard.suppressesSelfEvent(target, now)) return null;
      if (!this.repoGuard.allowRun(target, now))
        throw new PublicError('Repository loop guard refused this run: 3 runs already in the last 10 minutes');
    }
    if (this.core.require<{ paused: boolean }>('workflows', row.workflowId).paused)
      throw new PublicError('Workflow is paused');
    return this.core.execute('workflow.run', {
      id: row.workflowId,
      requestId: 'event-' + event.id,
    });
  }
  /** Spec file 00, row 253: a new mail message is offered to every enabled email trigger. A refused run does not stop the others. */
  async dispatchEmail(message: { messageId: string; from: string }) {
    await this.dispatch('email', emailEvent(message));
  }
  /** Spec file 00, row 253: an accepted chat message is offered to every enabled chat trigger. */
  async dispatchChat(message: { id: string; channel: string; user: string }) {
    await this.dispatch('chat', chatEvent(message));
  }
  /** Spec file 00, row 253: a branch push is offered to every enabled repository trigger. The payload is checked first. */
  async dispatchRepository(payload: any) {
    const event = repositoryEvent(payload);
    await this.dispatch('repository', event);
  }
  private async dispatch(kind: 'email' | 'chat' | 'repository', event: IncomingEvent) {
    for (const row of this.core.store.all<Trigger>('workflowTriggers')) {
      if (row.kind !== kind || !row.enabled) continue;
      await this.event(row.id, event).catch(() => undefined);
    }
  }
  async tick(now = Date.now()) {
    if (this.busy) return;
    this.busy = true;
    try {
      for (const candidate of this.core.store.all<Trigger>('workflowTriggers')) {
        const row = this.core.store.get<Trigger>('workflowTriggers', candidate.id);
        if (!row || !row.enabled || row.kind !== 'schedule' || !row.nextRun || row.nextRun > now)
          continue;
        const workflow = this.core.store.get<{ paused: boolean }>('workflows', row.workflowId);
        if (!workflow || workflow.paused) continue;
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
          const current = this.core.store.get<Trigger>('workflowTriggers', row.id);
          if (!current) continue;
          this.core.store.put('workflowTriggers', {
            ...current,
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
