import { advanceDelegations } from './delegation';
import { runProviderWithBusyRetry } from './session-busy';
import { orderForDrain } from './turn-scheduler';
import { globalTurnSlots, mayStartTurn } from './global-slots';
import { claimCoalesced, releaseCoalesced } from './turn-claim';
import { isEditLocked } from './edit-lock';
import { launchClaimStuck, TURN_START_GRACE_MS } from './drain-grace';
import { createTurnGate } from './turn-gate';
import { STALLED_RECHECK_MS } from './transient-recovery';
import { channelCeiling, laneMayDrain, preflightHolds, usageLimitHold } from './preflight-decision';
import { QuestionPendingError } from './public-error';
import { previewPending } from './task-preview';
import { assertSpawnAllowed } from './safe-mode';
import { memoryContext, consumeSteering } from './model-context';
import { ProviderError, PublicError, publicMessage } from './public-error';
import { childEnvironment } from './child-environment';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import type { Core } from './core';
import { uid } from './core';
import type { Agent, Delivery, Message } from '../shared/types';
// Reasoning text kept per turn, across all of its rounds (Batch 25 D4).
const THINKING_CAP = 65536;

export class Runtime {
  active = new Map<
    string,
    { abort: AbortController; agentId: string; deliveryId: string; launchedAt: number; started: boolean }
  >();
  /** Spec file 00, row 249: one writer per folder. The folder is the runner definition's cwd (decision in task_plan.md). */
  readonly folderGate = createTurnGate({ maxTurns: Number.MAX_SAFE_INTEGER });
  /** Host-wide turn slots across all agents (AUD-01-079); null is unbounded. */
  readonly globalSlots = globalTurnSlots();
  closed = false;
  scheduled = false;
  /** Timed re-checks for usage-limit holds, keyed by reset time (AUD-03-112). */
  private holdTimers = new Map<number, ReturnType<typeof setTimeout>>();
  private lockTimers = new Map<number, ReturnType<typeof setTimeout>>();
  steerRunning?: (deliveryId: string, text: string) => Promise<boolean>;
  /** AUD-03-112: a channel turn of this agent waits while its channel lane is at the ceiling set by active task turns. */
  private channelLaneSaturated(d: { agentId: string; lane?: string }): boolean {
    if (d.lane !== 'channel') return false;
    const laneOf = (deliveryId: string) => {
      try {
        return this.core.getDelivery(deliveryId).lane;
      } catch {
        return undefined;
      }
    };
    const runs = [...this.active.values()].filter((run) => run.agentId === d.agentId);
    const activeTask = runs.filter((run) => laneOf(run.deliveryId) === 'task').length;
    const activeChannel = runs.filter((run) => laneOf(run.deliveryId) === 'channel').length;
    const limit = this.core.store.get<any>('settings', 'preferences')?.parallelThreadsPerAgent || 16;
    return activeChannel >= channelCeiling(limit, activeTask);
  }
  /** Whether a provider has a credential (AUD-03-112 sign-in hold). The host replaces this with the vault check. */
  providerSignedIn: (providerId: string) => boolean = () => true;
  /** Whether a provider's launch breaker has tripped (AUD-03-112 provider-start hold). The runner registration sets it. */
  providerLaunchTripped: (providerId: string) => boolean = () => false;
  constructor(readonly core: Core) {
    core.onSteer = async (delivery) => {
      if (previewPending(delivery)) return false;
      const running = this.active.get(delivery.conversationId);
      if (!running || running.agentId !== delivery.agentId) return false;
      core.delivery({ ...delivery, status: 'held' });
      core.trace('steer.attempt', delivery.id);
      let accepted = false;
      try {
        accepted = (await this.steerRunning?.(running.deliveryId, delivery.text)) === true;
      } catch {}
      if (core.store.get('agents', delivery.agentId))
        core.delivery({
          ...delivery,
          status: accepted ? 'complete' : 'queued',
          ...(accepted ? { steeredInto: running.deliveryId } : {}),
        });
      core.trace(accepted ? 'steer.accepted' : 'steer.queue-fallback', delivery.id);
      this.schedule();
      return accepted;
    };
    core.onEnqueue = () => this.schedule();
    core.onInterrupt = (agentId, conversationId) => {
      for (const [cid, run] of this.active)
        if (run.agentId === agentId && (!conversationId || cid === conversationId))
          run.abort.abort();
    };
    for (const d of core.snapshot().deliveries)
      if (d.status === 'running')
        core.delivery({
          ...d,
          status: 'stopped',
          // The offline demo replays the same answer. A live turn continues from its partial answer, and only
          // when it ran no tools: a resume must not repeat tool side effects.
          // A stateless CLI runner starts a fresh process on resume, so its full answer would be added on top of
          // the saved part (review finding, Batch 25). Live HTTP text-only turns stay resumable.
          resumable:
            d.provider === 'demo' ||
            (core.store.get<any>('providers', d.provider ?? '')?.kind !== 'cli' &&
              !d.workSteps?.length),
          quietPending: false,
          error: 'Interrupted by server restart',
          workSteps: d.workSteps?.map((s) =>
            s.outcome === 'running'
              ? { ...s, outcome: 'error', durationMs: Math.max(0, Date.now() - s.startedAt) }
              : s,
          ),
        });
    for (const m of core.snapshot().messages)
      if (m.status === 'streaming') core.message({ ...m, status: 'stopped', interrupted: true });
    for (const a of core.snapshot().agents)
      if (a.status === 'working') core.store.put('agents', { ...a, status: 'idle' });
    this.schedule();
  }
  heldProviders = new Set<string>();
  private stallTimer?: ReturnType<typeof setTimeout>;
  private armStallRecheck() {
    if (this.stallTimer || this.closed) return;
    this.stallTimer = setTimeout(() => {
      this.stallTimer = undefined;
      this.schedule();
    }, STALLED_RECHECK_MS);
    this.stallTimer.unref?.();
  }
  schedule() {
    if (this.scheduled || this.closed) return;
    this.scheduled = true;
    queueMicrotask(() => {
      this.scheduled = false;
      void this.drain();
    });
  }
  async drain() {
    if (this.closed) return;
    advanceDelegations(this.core);
    // Spec file 01 section 7.2: human turns first, then the oldest (turn-scheduler orderForDrain).
    const now = Date.now();
    const deliveries = this.core.snapshot().deliveries;
    // AUD-01-076: an edited queued item is re-checked when its edit lock expires. One timer per expiry time.
    for (const d of deliveries) {
      if (d.status !== 'queued' || !isEditLocked(d, now) || this.lockTimers.has(d.editLockedUntil!)) continue;
      const until = d.editLockedUntil!;
      const timer = setTimeout(() => this.schedule(), until - now);
      timer.unref?.();
      this.lockTimers.set(until, timer);
      setTimeout(() => this.lockTimers.delete(until), until - now + 1).unref?.();
    }
    for (const d of orderForDrain(deliveries, now)) {
      const preferences = this.core.store.get<any>('settings', 'preferences');
      if (!mayStartTurn(this.globalSlots, this.active.size)) break;
      if (preferences?.threadsAtSameTime && this.active.size >= preferences.threadsAtSameTime) break;
      if (d.status !== 'queued') continue;
      // A co-queued member claimed by another head waits for that head's run (AUD-01-078).
      const fresh = this.core.getDelivery(d.id) as any;
      if (fresh.claimedBy && fresh.claimedBy !== d.id) continue;
      // Spec file 01 section 7.2: the ordered pre-flight holds decide whether this lane may start.
      const holder = this.core.store.get<Agent>('agents', d.agentId);
      const provider = this.core.store.get<any>('providers', holder?.provider || '');
      const usage = usageLimitHold(provider?.limits, Date.now());
      // Timed hold (AUD-03-112): re-check the lanes when the provider's quota resets. One timer per reset time.
      if (usage.resetAt !== undefined && !this.holdTimers.has(usage.resetAt)) {
        const timer = setTimeout(() => this.schedule(), usage.resetAt - Date.now());
        timer.unref?.();
        this.holdTimers.set(usage.resetAt, timer);
        setTimeout(() => this.holdTimers.delete(usage.resetAt!), usage.resetAt - Date.now() + 1).unref?.();
      }
      const holds = preflightHolds({
        conversationActive: this.active.has(d.conversationId),
        providerHeld:
          this.heldProviders.has(holder?.provider || '') || this.providerLaunchTripped(holder?.provider || ''),
        previewPending: previewPending(d),
        compacting: d.contextState === 'compacting',
        usageLimited: usage.held,
        taskLimitReached:
          [...this.active.values()].filter((run) => run.agentId === d.agentId).length >=
          (preferences?.parallelThreadsPerAgent || 16),
        channelPaused: this.core.store.get<any>('channelTasks', d.conversationId)?.status === 'stopped',
        channelSaturated: this.channelLaneSaturated(d),
        // AUD-03-112: the conversation's turn was stopped and has not ended yet.
        stoppedTurn: this.active.get(d.conversationId)?.abort.signal.aborted === true,
        // AUD-03-112: this agent's own turn awaiting its start confirmation, within the 5-minute start grace.
        providerAwaitingStart: [...this.active.values()].some(
          (run) => !run.started && !launchClaimStuck(run, Date.now()) && run.agentId === d.agentId,
        ),
        signedOut: !!this.core.store.get<any>('agents', d.agentId)?.provider &&
          !this.providerSignedIn(this.core.store.get<any>('agents', d.agentId).provider),
      });
      // AUD-01-082: a stopped turn that still holds this lane is rechecked every 5 seconds.
      if (holds.has('stopped-turn')) this.armStallRecheck();
      if (!laneMayDrain(holds)) continue;
      const agent = this.core.store.get<Agent>('agents', d.agentId);
      if (!agent) {
        this.core.delivery({ ...d, status: 'error', error: 'Agent was deleted' });
        continue;
      }
      // AUD-00-249-D: a turn flagged browserControl takes the exclusive browser lock; others never wait on it.
      const ticket = this.folderGate.tryEnter({
        agentId: agent.id,
        folder: this.core.store.get<{ cwd?: string }>('runners', agent.provider)?.cwd,
        browser: d.browserControl === true,
      });
      if (!ticket) continue;
      const abort = new AbortController();
      const claimed = claimCoalesced(this.core, d);
      const entry = { abort, agentId: d.agentId, deliveryId: d.id, launchedAt: Date.now(), started: false };
      this.active.set(d.conversationId, entry);
      // AUD-04-047: a claim that has not started inside the grace window is aborted so the lane is released.
      const grace = setTimeout(() => {
        if (this.active.get(d.conversationId) === entry && launchClaimStuck(entry, Date.now())) abort.abort();
      }, TURN_START_GRACE_MS);
      grace.unref?.();
      void this.run(d, agent, abort.signal).finally(() => {
        ticket.release();
        releaseCoalesced(this.core, claimed);
        this.active.delete(d.conversationId);
        // AUD-01-001 shutdown: after close() the database may already be closed; a finishing turn must not touch it.
        if (this.closed) return;
        const a = this.core.store.get<Agent>('agents', d.agentId);
        if (a && !Array.from(this.active.values()).some((r) => r.agentId === a.id))
          this.core.store.put('agents', {
            ...a,
            provider: a.pendingProvider || a.provider,
            model: a.pendingModel || a.model,
            effort: a.pendingEffort || a.effort,
            pendingEffort: undefined,
            pendingProvider: undefined,
            pendingModel: undefined,
            status: a.status === 'error' ? 'error' : 'idle',
          });
        this.core.changed();
        this.schedule();
      });
    }
  }
  onComplete?: (d: Delivery, text: string) => void;
  resolveAgent?: (agent: Agent) => Agent;
  async run(d: Delivery, a: Agent, signal: AbortSignal) {
    try {
      if (d.channelRequestId)
        d = this.core.store.transaction(() => {
          const prepared = this.core.prepareChannelPacket(d);
          this.core.delivery(prepared);
          return prepared;
        });
    } catch (error) {
      const text = publicMessage(error);
      this.core.delivery({ ...d, status: 'error', error: text });
      this.core.message({
        id: uid('message'),
        agentId: a.id,
        conversationId: d.conversationId,
        deliveryId: d.id,
        role: 'assistant',
        text,
        status: 'error',
        createdAt: Date.now(),
        pinned: false,
      });
      this.core.changed();
      return;
    }
    a = this.resolveAgent?.(a) || a;
    const c = this.core;
    d.steering = consumeSteering(c, a.id, d.conversationId);
    // A retried turn writes over its failed answer: the reply keeps the same message id and position.
    const failedReply = c
      .snapshot()
      .messages.find((m) => m.deliveryId === d.id && m.role === 'assistant');
    // A resumed turn keeps the partial answer already shown and appends to it.
    const resumedText = d.resumed && failedReply ? failedReply.text : '';
    const message: Message = {
      id: failedReply?.id ?? uid('message'),
      conversationId: d.conversationId,
      agentId: a.id,
      role: 'assistant',
      deliveryId: d.id,
      provider: a.provider,
      model: a.model,
      text: resumedText,
      status: 'streaming',
      createdAt: failedReply?.createdAt ?? Date.now() + 1,
      pinned: false,
    };
    c.store.transaction(() => {
      c.delivery({ ...d, status: 'running', provider: a.provider, model: a.model });
      c.store.put('agents', {
        ...c.require<Agent>('agents', a.id),
        status: 'working',
        updatedAt: Date.now(),
      });
      c.message(message);
    });
    c.changed();
    let pending = '',
      pendingThinking = '',
      lastFlush = 0;
    const flush = () => {
      if (!pending && !pendingThinking) return;
      message.text += pending;
      if (pendingThinking) message.reasoning = (message.reasoning || '') + pendingThinking;
      pending = '';
      pendingThinking = '';
      if (c.store.get('agents', a.id)) {
        c.message(message);
        c.changed();
      }
      lastFlush = Date.now();
    };
    // Reasoning is capped across every round of this turn, so a long chain of tool rounds cannot grow it past the cap.
    let thinkingTotal = 0;
    // AUD-01-082: output already streamed, so a busy-session retry would repeat text and is not attempted.
    let streamedOutput = false;
    const delta = (text: string, channel?: 'thinking') => {
      streamedOutput = true;
      const launch = this.active.get(d.conversationId);
      if (launch?.deliveryId === d.id) launch.started = true;
      if (channel === 'thinking') {
        const room = THINKING_CAP - thinkingTotal;
        if (room <= 0) return;
        text = text.slice(0, room);
        thinkingTotal += text.length;
        pendingThinking += text;
      } else pending += text;
      if (pending.length + pendingThinking.length >= 8192 || Date.now() - lastFlush >= 45) flush();
    };
    try {
      if (a.provider === 'demo')
        await demoStream(
          a,
          d.text + (d.steering ? `\nSteering for this turn: ${d.steering}` : ''),
          delta,
          signal,
          {
            peerReplies: d.packet,
            resumeSkip: resumedText.length,
            // A turn that already has an answer on this delivery is a retry of it.
            retry: !!failedReply,
            memories: [
              c.store.get<any>('settings', 'preferences')?.sharedInstructions || '',
              a.instructions,
              memoryContext(c, a.id, d.text),
            ].filter(Boolean),
            skills: c
              .snapshot()
              .skills.filter((s) => s.enabled && s.agentIds.includes(a.id))
              .map((s) => ({ name: s.name, content: s.content })),
          },
        );
      else if (this.external)
        await runProviderWithBusyRetry(() => this.external!(a, d, delta, signal), {
          sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
          streamed: () => streamedOutput,
          aborted: () => signal.aborted,
        });
      else throw new PublicError('Provider is not available');
      flush();
      if (c.store.db.prepare('SELECT id FROM deliveries WHERE id=?').get(d.id)) {
        const actual = c.getDelivery(d.id);
        message.provider = actual.provider || a.provider;
        message.model = actual.model || a.model;
      }
      message.status = signal.aborted ? 'stopped' : 'complete';
      if (c.store.get('agents', a.id)) {
        c.store.transaction(() => {
          c.message(message);
          if (!signal.aborted) c.consumeChannelPacket(d);
          c.delivery({ ...c.getDelivery(d.id), status: signal.aborted ? 'stopped' : 'complete' });
        });
      }
    } catch (e: any) {
      flush();
      if (e instanceof QuestionPendingError && !signal.aborted) {
        message.status = 'complete';
        const question = c.store.get<import('../shared/types').AgentQuestion>(
          'questions',
          e.questionId,
        );
        // The continuation is a new provider turn: retain the question in ordinary
        // transcript context instead of relying on an in-memory tool-call stack.
        const prompt = question
          ? [
              question.text,
              ...question.options.map(
                (option, index) =>
                  `${String.fromCharCode(65 + index)}. ${option.label} — ${option.hint}`,
              ),
            ].join('\n')
          : 'Waiting for your answer';
        message.text += (message.text ? '\n\n' : '') + prompt;
        c.store.transaction(() => {
          c.message(message);
          c.delivery({ ...c.getDelivery(d.id), status: 'held' });
        });
        c.changed();
        return;
      }
      const stopped = signal.aborted;
      // A stream break keeps the partial answer as a stopped turn that can be resumed.
      const streamBreak = !stopped && !!(e as any)?.streamBreak;
      message.status = stopped || streamBreak ? 'stopped' : 'error';
      if (!stopped && !streamBreak)
        message.text += (message.text ? '\n\nProvider error: ' : '') + publicMessage(e);
      if (!stopped && !streamBreak && e instanceof ProviderError) {
        message.errorReason = e.reason;
        message.errorProvider = e.provider;
        message.errorLimit = e.limit;
      }
      // AUD-01-001 shutdown: once the database is closed, a live turn's stopped state is left to startup recovery (L81-L106).
      if (c.store.db.isOpen && c.store.get('agents', a.id)) {
        c.store.transaction(() => {
          c.message(message);
          c.delivery({
            ...c.getDelivery(d.id),
            status: stopped || streamBreak ? 'stopped' : 'error',
            error: stopped || streamBreak ? undefined : message.text,
            resumable: streamBreak,
          });
          if (!stopped && !streamBreak)
            c.store.put('agents', { ...c.require<Agent>('agents', a.id), status: 'error' });
        });
      }
    }
    // AUD-01-001 shutdown: once the database is closed, no completion work reads or writes it.
    if (!c.store.db.isOpen) return;
    if (
      d.sender &&
      !d.parentDeliveryId &&
      !d.summaryFor &&
      c.store.get<Agent>('agents', d.sender) &&
      message.status === 'complete'
    ) {
      const policy = c.store.get<any>('communicationPolicies', d.sender);
      const updateId = 'update-' + d.id;
      if (
        (!policy || policy.allowed.includes(a.id)) &&
        !c.store.db.prepare('SELECT id FROM messages WHERE id=?').get(updateId)
      ) {
        c.message({
          id: updateId,
          agentId: d.sender,
          conversationId: d.sender,
          role: 'system',
          text: 'Update from ' + a.name + '\n' + message.text,
          status: 'complete',
          createdAt: Date.now(),
          pinned: false,
        });
        c.trace('teammate.update-returned', updateId);
      }
    }
    if (c.store.db.prepare('SELECT id FROM deliveries WHERE id=?').get(d.id))
      this.onComplete?.(c.getDelivery(d.id), message.text);
    c.changed();
  }
  external?: (
    a: Agent,
    d: Delivery,
    delta: (text: string, channel?: 'thinking') => void,
    signal: AbortSignal,
  ) => Promise<void>;
  async settle(timeout = 3000) {
    const until = Date.now() + timeout;
    while (this.active.size && Date.now() < until) await new Promise((r) => setTimeout(r, 10));
  }
  close() {
    this.closed = true;
    if (this.stallTimer) clearTimeout(this.stallTimer);
    for (const run of this.active.values()) run.abort.abort();
  }
}
export function demoStream(
  agent: Agent,
  prompt: string,
  delta: (text: string) => void,
  signal: AbortSignal,
  context?: {
    peerReplies?: string;
    resumeSkip?: number;
    retry?: boolean;
    memories: string[];
    skills: { name: string; content: string }[];
  },
): Promise<void> {
  assertSpawnAllowed();
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [fileURLToPath(new URL('./demo-provider.mjs', import.meta.url))],
      {
        stdio: ['pipe', 'pipe', 'pipe'],
        shell: false,
        windowsHide: true,
        env: {
          ...childEnvironment(),
          ...(process.versions.electron ? { ELECTRON_RUN_AS_NODE: '1' } : {}),
        },
      },
    );
    let completed = false,
      settled = false,
      total = 0;
    const lines = createInterface({ input: child.stdout });
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', abort);
      lines.close();
      child.kill();
      error ? reject(error) : resolve();
    };
    const abort = () => finish(new PublicError('Stopped'));
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) {
      abort();
      return;
    }
    child.on('error', (e) => finish(e));
    // exit can precede the final stdout data on Windows; close means pipes drained.
    child.on('close', (code) =>
      finish(
        completed && code === 0
          ? undefined
          : Object.assign(new PublicError('Provider process ended before completing'), {
              streamBreak: true,
            }),
      ),
    );
    lines.on('line', (line) => {
      try {
        total += line.length;
        if (total > 1000000) throw new PublicError('Provider output limit exceeded');
        const event = JSON.parse(line);
        if (event.type === 'delta' && typeof event.text === 'string') delta(event.text);
        else if (event.type === 'complete') {
          completed = true;
        } else if (event.type === 'error')
          finish(new PublicError('Offline provider reported an error'));
      } catch (e: any) {
        finish(e);
      }
    });
    child.stdin.on('error', () => finish(new PublicError('Provider input closed')));
    child.stdout.on('error', () => finish(new PublicError('Provider output closed')));
    child.stderr.resume();
    child.stdin.end(
      JSON.stringify({
        name: agent.name,
        title: agent.title,
        model: agent.model,
        prompt,
        context,
      }) + '\n',
    );
  });
}
