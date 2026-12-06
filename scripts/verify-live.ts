import { runScenarioAttempts, firstChunkStop, type ScenarioAttempt } from './scenario-attempts';
import '../server/environment';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { registerKnowledge } from '../server/knowledge';
import { registerLocalCatalog } from '../server/local-catalog';
import { Depth } from '../server/depth';
import { Routines } from '../server/routines';
import { Workflows } from '../server/workflows';
import { WorkflowTriggers } from '../server/workflow-triggers';
import type { Agent, Delivery, Graph, Message, Provider } from '../shared/types';
import {
  assertFreeModel,
  digest,
  redact,
  safeFailure,
  selectFreeModels,
  until,
} from './live-checks';

type Result = {
  area: string;
  status: 'PASS' | 'FAIL' | 'STUB';
  evidence: unknown;
  attemptCount?: number;
  attempts?: ScenarioAttempt[];
  modelDigest?: string | null;
  failureStep?: string;
};
const areas = [
  'basics',
  'agent-to-agent',
  'three-agent-combination',
  'routine',
  'memory-and-skill',
  'workflow',
  'prebuilt-agents',
];
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
function check(value: unknown, reason: string): asserts value {
  if (!value) throw new Error(reason);
}

/** Separate process, real database reopen. No provider calls and no inherited credential required. */
async function historyCheck(dir: string) {
  const expected = JSON.parse(readFileSync(join(dir, 'history-check.json'), 'utf8')) as {
    id: string;
    hash: string;
    status: string;
  }[];
  const core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  try {
    for (const row of expected) {
      const message = core.getMessage(row.id);
      check(
        digest(message.text) === row.hash && message.status === row.status,
        'Persisted history changed',
      );
      if (message.role === 'assistant') assertFreeModel(message.model);
    }
    console.log(JSON.stringify({ status: 'PASS', reopenedMessages: expected.length }));
  } finally {
    runtime.close();
    await runtime.settle();
    core.store.close();
  }
}

export async function main() {
  const results: Result[] = [];
  const transport: {
    request: number;
    modelDigest: string;
    httpStatus: number;
    eventStream: boolean;
  }[] = [];
  const attempts: unknown[] = [];
  const secretValues = Object.entries(process.env)
    .filter(([key, value]) => /(?:_API_KEY|_SECRET|_TOKEN)$/.test(key) && !!value)
    .map(([, value]) => value!);
  const root = resolve('.');
  const runId = randomUUID();
  const dir = join(root, '.agentdesk', 'live-verification', runId);
  const reportPath = join(root, 'artifacts', 'round12', 'live.json');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  mkdirSync(resolve('artifacts/round12'), { recursive: true });
  let core = new Core(new Store(dir));
  let runtime = new Runtime(core);
  const secrets = new Secrets(core.store);
  registerProviders(core, secrets, runtime);
  const provider = core.snapshot().providers.find((p) => p.environmentManaged);
  let depth: Depth | undefined, routines: Routines | undefined;
  let workflows: Workflows | undefined, triggers: WorkflowTriggers | undefined;
  const nativeFetch = globalThis.fetch;
  const startedAt = new Date().toISOString();
  let models: string[] = [],
    currentModel = '',
    blocked = '';
  const chunks = new Map<string, number>();
  const received = new Map<string, string>();
  const failedChecks: string[] = [];
  const rows: unknown[] = [];
  let scenario = '',
    scenarioAttempt = 0,
    currentStep = 'setup';
  let markStep = (_name: string) => {};
  const chunkHooks = new Map<string, () => void>();
  const totalChunks = () => [...chunks.values()].reduce((a, b) => a + b, 0);
  const record = async (area: string, fn: () => Promise<unknown>) => {
    scenario = area;
    if (blocked) {
      results.push({
        area,
        status: 'STUB',
        attemptCount: 0,
        attempts: [],
        modelDigest: null,
        failureStep: 'preflight',
        evidence: { reason: blocked },
      });
      return;
    }
    let chunkBase = totalChunks(),
      toolBase = core.store.all('agentToolEvents').length;
    const rowStart = rows.length;
    const at = Date.now();
    const result = await runScenarioAttempts({
      modelDigest: () => (currentModel ? digest(currentModel) : null),
      sideEffectFree: () =>
        totalChunks() === chunkBase && core.store.all('agentToolEvents').length === toolBase,
      beforeRetry: async () => {
        await idle();
        currentModel = models[(models.indexOf(currentModel) + 1) % models.length];
        for (const agent of [a, b, c])
          await core.execute('agent.update', {
            id: agent.id,
            provider: provider!.id,
            model: currentModel,
          });
      },
      run: async (context) => {
        scenarioAttempt = context.attempt;
        chunkBase = totalChunks();
        toolBase = core.store.all('agentToolEvents').length;
        markStep = (name) => {
          currentStep = name;
          context.step(name);
        };
        markStep('setup');
        return fn();
      },
    });
    for (const attempt of result.attempts) {
      const turns = (rows.slice(rowStart) as any[]).filter(
        (row) => row.scenarioAttempt === attempt.attempt,
      );
      attempt.modelDigests = [...new Set<string>(turns.map((row) => row.modelDigest))];
      attempt.turnAttemptCount = turns.length;
      if (turns.length) attempt.modelDigest = turns.at(-1).modelDigest;
    }
    const last = result.attempts.at(-1)!;
    if (result.status === 'FAIL') failedChecks.push(last.reason || 'Scenario failed');
    results.push({
      area,
      status: result.status,
      modelDigest: last.modelDigest,
      attemptCount: result.attemptCount,
      attempts: result.attempts,
      ...(result.status === 'FAIL' ? { failureStep: last.step } : {}),
      evidence: {
        elapsedMs: Date.now() - at,
        observations: result.status === 'PASS' ? result.value : undefined,
        reason: last.reason ? redact(last.reason, secretValues) : undefined,
        turnAttempts: rows.slice(rowStart),
      },
    });
  };
  const send = (agent: Agent, text: string, conversationId?: string) =>
    core.execute('message.send', {
      agentId: agent.id,
      text,
      clientMessageId: randomUUID(),
      ...(conversationId ? { conversationId } : {}),
    }) as Promise<Delivery>;
  const answer = (d: Delivery) =>
    core.snapshot().messages.find((m) => m.role === 'assistant' && m.deliveryId === d.id)!;
  const completed = async (d: Delivery) => {
    await until(() => ['complete', 'error', 'stopped'].includes(core.getDelivery(d.id).status));
    check(
      core.getDelivery(d.id).status === 'complete',
      core.getDelivery(d.id).error || 'Delivery did not complete',
    );
    const message = answer(d);
    check(message?.text.trim() && (chunks.get(d.id) || 0) > 0, 'No actual reply received');
    check(message.provider === provider!.id, 'Unexpected provider');
    assertFreeModel(message.model);
    return message;
  };
  const brief = (m: Message) => ({
    id: m.id,
    deliveryId: m.deliveryId,
    text: m.text,
    modelDigest: digest(m.model!),
    chunks: chunks.get(m.deliveryId!),
  });
  const createAgent = (
    name: string,
    instructions = 'Answer controlled verification tasks concisely. Use the requested tools, do not invent their results.',
  ) =>
    core.execute('agent.create', {
      name,
      instructions,
      provider: provider!.id,
      model: currentModel,
    }) as Promise<Agent>;
  const idle = async () => until(() => runtime.active.size === 0, 150000);
  let a: Agent, b: Agent, c: Agent;
  try {
    if (!provider?.enabled)
      blocked = 'Environment credential unavailable; no demo fallback attempted';
    else {
      for (let attempt = 1; attempt <= 3; attempt++) {
        const at = Date.now();
        try {
          // The public catalog needs no credential. No authorization is sent on this probe.
          const response = await nativeFetch(provider.baseUrl + '/models', {
            signal: AbortSignal.timeout(12000),
            redirect: 'error',
          });
          attempts.push({
            attempt,
            httpStatus: response.status,
            elapsedMs: Date.now() - at,
            authenticated: false,
          });
          if (!response.ok) {
            if (attempt < 3) {
              await pause(1000);
              continue;
            }
            throw new Error('Catalog unavailable');
          }
          const text = await response.text();
          check(Buffer.byteLength(text) <= 4000000, 'Catalog exceeds size bound');
          models = selectFreeModels(JSON.parse(text));
          check(models.length > 0, 'No zero-priced tool-capable free models available');
          currentModel = models[0];
          break;
        } catch (e) {
          attempts.push({
            attempt,
            failure: safeFailure(e),
            elapsedMs: Date.now() - at,
            authenticated: false,
          });
          if (attempt < 3) await pause(1000);
        }
      }
      if (!models.length)
        blocked =
          'Catalog/network unavailable or no eligible free models; no authenticated generation attempted';
    }
    if (!blocked) {
      core.store.put('providers', { ...provider!, models });
      // Observe the actual native transport, never replace a reply. Guard before any authenticated request.
      globalThis.fetch = async (input, init) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        check(
          url === provider!.baseUrl + '/chat/completions',
          'Unexpected live transport destination',
        );
        check(
          init?.method === 'POST' && typeof init.body === 'string',
          'Expected explicit generation request',
        );
        const body = JSON.parse(init.body);
        assertFreeModel(body.model);
        check(
          models.includes(body.model) && body.stream === true,
          'Unapproved model or nonstreaming request',
        );
        const response = await nativeFetch(input, init);
        transport.push({
          request: transport.length + 1,
          modelDigest: digest(body.model),
          httpStatus: response.status,
          eventStream: response.headers.get('content-type')?.includes('text/event-stream') === true,
        });
        return response;
      };
      const external = runtime.external!;
      runtime.external = async (agent, delivery, delta, signal) => {
        check(agent.provider === provider!.id, 'Only the environment provider may execute');
        assertFreeModel(agent.model);
        // One turn per scenario attempt. The outer safety gate owns the three-attempt budget.
        const observation: any = {
          scenario,
          scenarioAttempt,
          deliveryId: delivery.id,
          step: currentStep,
          attempt: scenarioAttempt,
          modelDigest: digest(agent.model),
        };
        rows.push(observation);
        try {
          await external(
            agent,
            delivery,
            (text) => {
              chunks.set(delivery.id, (chunks.get(delivery.id) || 0) + 1);
              received.set(delivery.id, (received.get(delivery.id) || '') + text);
              delta(text);
              const hook = chunkHooks.get(delivery.id);
              if (hook) {
                chunkHooks.delete(delivery.id);
                hook();
              }
            },
            signal,
          );
          if (!chunks.has(delivery.id) && !signal.aborted) throw new Error('Empty provider turn');
          observation.status = signal.aborted ? 'STOPPED' : 'PASS';
        } catch (e) {
          observation.status = 'FAIL';
          observation.reason = (e as Error).message;
          throw e;
        }
      };
      depth = new Depth(core, runtime);
      registerKnowledge(core, secrets);
      registerLocalCatalog(core);
      routines = new Routines(core);
      workflows = new Workflows(core, runtime);
      triggers = new WorkflowTriggers(core, secrets);
      a = await createAgent('Coordinator');
      b = await createAgent('Arithmetic');
      c = await createAgent('Review');
    }
    await record(areas[0], async () => {
      markStep('stream');
      const first = await completed(await send(a!, 'Reply exactly HELLO_LIVE.'));
      check(first.text.includes('HELLO_LIVE'), 'Unexpected greeting');
      check(
        transport.some((t) => t.httpStatus === 200 && t.eventStream),
        'Initial response was not an event stream',
      );
      markStep('queue');
      const long = await send(
        a!,
        'Write the numbers 1 through 500, one number per line, with no tools.',
      );
      let queuePromise: Promise<Delivery> | undefined, steerPromise: Promise<unknown> | undefined;
      let queuedWhileBusy = false;
      chunkHooks.set(long.id, () => {
        queuedWhileBusy = core.getDelivery(long.id).status === 'running';
        queuePromise = send(
          a!,
          'Follow the steering note for this turn, and answer in five words.',
        );
        steerPromise = core.execute('message.steer', {
          agentId: a!.id,
          text: 'Start the next response with STEER_OK.',
        });
      });
      const longResult = await completed(long);
      check(queuePromise && queuedWhileBusy, 'Second message was not queued while busy');
      const queued = await queuePromise;
      check(queued.status === 'queued', 'Second message was not queued while busy');
      markStep('steer');
      await steerPromise;
      const queuedResult = await completed(queued);
      check(queuedResult.text.includes('STEER_OK'), 'Queued steering was not followed');
      markStep('stop');
      const stopping = await send(
        a!,
        'Write the numbers 1 through 1000, one per line, with no tools.',
      );
      let interruptPromise: Promise<unknown> | undefined;
      const gate = firstChunkStop(
        () => core.getDelivery(stopping.id).status === 'running',
        () => {
          interruptPromise = core.execute('agent.interrupt', {
            id: a!.id,
            conversationId: stopping.conversationId,
          });
        },
      );
      chunkHooks.set(stopping.id, gate.observe);
      await until(() =>
        ['stopped', 'complete', 'error'].includes(core.getDelivery(stopping.id).status),
      );
      await interruptPromise;
      const stopped = core.getDelivery(stopping.id);
      check(stopped.status !== 'error', stopped.error || 'Stop turn failed');
      if (gate.result.stopRequested)
        check(stopped.status === 'stopped', 'Requested stop did not stop delivery');
      chunkHooks.delete(stopping.id);
      await idle();
      return {
        first: brief(first),
        queue: brief(queuedResult),
        queuedWhileBusy,
        initialStreamChunks: chunks.get(long.id),
        initialStreamHash: digest(longResult.text),
        stopped: stopping.id,
        liveStop: {
          ...gate.result,
          deliveryStatus: stopped.status,
          bestEffort: true,
          deterministicEvidence: 'tests/scenario-attempts.test.ts',
        },
        steeringSemantics: 'Persisted note applied to next turn, not mid-token provider steering',
      };
    });
    await record(areas[1], async () => {
      markStep('delegate');
      await idle();
      await core.execute('agent.policy', { agentId: a!.id, allowed: [] });
      let denied = false;
      try {
        await core.execute('agent.message', {
          fromId: a!.id,
          toId: b!.id,
          text: 'Denied test',
          clientMessageId: randomUUID(),
        });
      } catch (e) {
        denied = /policy/.test((e as Error).message);
      }
      check(denied, 'Communication policy did not deny');
      await core.execute('agent.policy', { agentId: a!.id, allowed: [b!.id] });
      const task = await send(
        a!,
        `Use the delegate tool exactly once to assign agent ${b!.id} the task: Calculate 17 + 25 and reply with the answer. Do not calculate it yourself. Then say waiting.`,
      );
      await completed(task);
      const delegated = core
        .snapshot()
        .deliveries.find((d) => d.sender === a!.id && d.agentId === b!.id);
      check(delegated, 'Model did not actually delegate');
      const reply = await completed(delegated);
      await until(() => !!core.snapshot().messages.find((m) => m.id === 'update-' + delegated.id));
      const update = core.getMessage('update-' + delegated.id);
      check(
        reply.text.includes('42') &&
          update.conversationId === a!.id &&
          reply.conversationId === b!.id &&
          update.text.includes(reply.text),
        'Reply or both conversation records missing',
      );
      return {
        policyDenied: denied,
        delegatedDelivery: delegated.id,
        reply: brief(reply),
        updateMessage: update.id,
        actualModelToolEvents: core.store
          .all<any>('agentToolEvents')
          .filter((e) => e.deliveryId === task.id)
          .map((e) => ({ name: e.name, status: e.status })),
      };
    });
    await record(areas[2], async () => {
      markStep('delegate-two');
      await idle();
      await core.execute('agent.policy', { agentId: a!.id, allowed: [b!.id, c!.id] });
      const before = new Set(core.snapshot().deliveries.map((d) => d.id));
      const task = await send(
        a!,
        `Use delegate twice: ask ${b!.id} to compute 5 + 7; ask ${c!.id} to compute 6 * 7. Do not invent replies. Then say waiting for updates.`,
      );
      await completed(task);
      const work = core
        .snapshot()
        .deliveries.filter((d) => !before.has(d.id) && d.sender === a!.id);
      check(
        work.length === 2 && new Set(work.map((d) => d.agentId)).size === 2,
        'Lead did not delegate to both teammates',
      );
      const replies = await Promise.all(work.map(completed));
      await until(() =>
        work.every((d) => core.snapshot().messages.some((m) => m.id === 'update-' + d.id)),
      );
      markStep('combine');
      const combined = await completed(
        await send(
          a!,
          'Using both teammate updates now in your history, give one combined answer with both arithmetic results. Do not delegate again.',
        ),
      );
      check(
        combined.text.includes('12') && combined.text.includes('42'),
        'Combined answer lacks both results',
      );
      return {
        replies: replies.map(brief),
        combined: brief(combined),
        continuation:
          'An explicit owner continuation asks the lead to combine the returned updates; no automatic orchestration claim',
      };
    });
    await record(areas[3], async () => {
      markStep('schedule');
      await idle();
      const routine = await core.execute('routine.save', {
        name: 'Live minute check',
        agentId: b!.id,
        prompt: 'Reply exactly MINUTE_OK.',
        kind: 'cron',
        cron: '* * * * *',
        time: '00:00',
        timezone: 'UTC',
        startAt: Date.now(),
      });
      try {
        // Observe two real wall-clock occurrences. No manual tick or fabricated future clock.
        await until(
          () => core.snapshot().deliveries.filter((d) => d.routineId === routine.id).length >= 2,
          135000,
        );
        await core.execute('routine.toggle', { id: routine.id, enabled: false });
        const deliveries = core.snapshot().deliveries.filter((d) => d.routineId === routine.id);
        check(deliveries.length === 2, 'Unexpected routine delivery count');
        const expected = [routine.nextRun, routine.nextRun + 60000];
        const observed = deliveries.map((d, i) => ({
          id: d.id,
          dueAt: expected[i],
          createdAt: d.createdAt,
          delayMs: d.createdAt - expected[i],
        }));
        check(
          observed.every((o) => o.delayMs >= 0 && o.delayMs <= 11000),
          'Routine fired outside the scheduler interval',
        );
        const replies = await Promise.all(deliveries.map(completed));
        check(
          replies.every((m) => m.text.includes('MINUTE_OK') && m.conversationId === b!.id),
          'Routine result not visible in agent chat',
        );
        return { observed, replies: replies.map(brief), manualTick: false };
      } finally {
        await core.execute('routine.toggle', { id: routine.id, enabled: false });
      }
    });
    await record(areas[4], async () => {
      markStep('memory');
      await idle();
      const memoryValue = 'violet-' + randomUUID().slice(0, 8);
      await core.execute('memory.save', {
        agentId: c!.id,
        text: `The project verification color is ${memoryValue}.`,
        always: true,
      });
      const installed =
        core.store.get<any>('catalogInstalls', 'local-review') ||
        (await core.execute('catalog.install', { id: 'local-review' }));
      const skill = core.require<any>('skills', installed.recordId);
      const skillMarker = 'SKILL_' + randomUUID().slice(0, 8);
      await core.execute('skill.save', {
        ...skill,
        agentIds: [c!.id],
        content:
          skill.content +
          '\nWhen applying this skill, end with the exact verification marker ' +
          skillMarker +
          '.',
        revision: skill.revision,
      });
      const thread = await core.execute('thread.create', {
        agentId: c!.id,
        name: 'Fresh memory check',
      });
      const memory = await completed(
        await send(
          c!,
          'What is the project verification color in your saved workspace context? Reply with the value only.',
          thread.id,
        ),
      );
      check(memory.text.includes(memoryValue), 'New chat did not recall saved memory');
      markStep('skill');
      const usage = await completed(
        await send(
          c!,
          'Apply your evidence-review skill to this claim: all production installs are certified. The supplied evidence consists only of one local unit test. Clearly say that certification is unsupported and identify missing evidence.',
          thread.id,
        ),
      );
      check(
        /(?:unsupported|not supported|cannot|insufficient|not.*certif)/i.test(usage.text) &&
          /(?:evidence|missing|test)/i.test(usage.text) &&
          usage.text.includes(skillMarker),
        'Skill behavior was not evident in the reply',
      );
      return {
        memory: brief(memory),
        installedSkill: installed.id,
        markerOnlyInSkill: skillMarker,
        skillResponse: brief(usage),
        limitation:
          'Behavioral evidence of supplied skill guidance, not proof that model internal reasoning used a particular source',
      };
    });
    await record(areas[5], async () => {
      markStep('trigger');
      await idle();
      const graph: Graph = {
        nodes: [
          {
            id: 'start',
            kind: 'trigger',
            name: 'Trigger',
            text: 'Reply exactly WORKFLOW_OK.',
            x: 0,
            y: 0,
          },
          { id: 'worker', kind: 'agent', name: 'Agent', agentId: b!.id, text: '', x: 200, y: 0 },
          {
            id: 'condition',
            kind: 'condition',
            name: 'Check',
            text: '',
            check: 'contains: WORKFLOW_OK',
            x: 400,
            y: 0,
          },
          { id: 'review', kind: 'approval', name: 'Owner approval', text: '', x: 600, y: 0 },
          { id: 'done', kind: 'output', name: 'Done', text: 'Approved', x: 800, y: 0 },
          {
            id: 'no',
            kind: 'output',
            name: 'Rejected condition',
            text: 'Unexpected answer',
            x: 600,
            y: 200,
          },
        ],
        edges: [
          { id: 'a', from: 'start', to: 'worker', type: 'text' },
          { id: 'b', from: 'worker', to: 'condition', type: 'text' },
          { id: 'c', from: 'condition', to: 'review', type: 'text', branch: 'yes' },
          { id: 'd', from: 'review', to: 'done', type: 'text' },
          { id: 'e', from: 'condition', to: 'no', type: 'text', branch: 'no' },
        ],
      };
      const workflow = await core.execute('workflow.create', {
        name: 'Live gated workflow',
        graph,
      });
      const trigger = await core.execute('workflow.trigger', {
        id: workflow.id,
        kind: 'webhook',
        enabled: true,
        cron: '* * * * *',
        timezone: 'UTC',
      });
      try {
        const timestamp = String(Date.now()),
          deliveryId = randomUUID(),
          body = Buffer.from('{}');
        const signature = createHmac('sha256', trigger.secret)
          .update(timestamp + '.' + deliveryId + '.')
          .update(body)
          .digest('hex');
        const run = await triggers!.signedWebhook(
          trigger.id,
          timestamp,
          deliveryId,
          signature,
          body,
        );
        await until(() => core.require<any>('runs', run.id).status !== 'running');
        const pending = core.require<any>('runs', run.id);
        check(pending.status === 'approval', 'Workflow did not pause at approval');
        const step = pending.steps.find((s: any) => s.nodeId === 'worker');
        const message = await completed(core.getDelivery(step.deliveryId));
        await pause(200);
        check(
          core.require<any>('runs', run.id).status === 'approval',
          'Approval did not stay paused',
        );
        markStep('approve-resume');
        await core.execute('workflow.decide', { id: run.id, nodeId: 'review', approved: true });
        await until(() => core.require<any>('runs', run.id).status !== 'running');
        check(core.require<any>('runs', run.id).status === 'done', 'Workflow did not resume');
        return {
          runId: run.id,
          signedTrigger: true,
          paused: true,
          ownerDecision: 'Script explicitly executes the owner approval command',
          resumed: true,
          reply: brief(message),
          steps: core
            .require<any>('runs', run.id)
            .steps.map((s: any) => ({ nodeId: s.nodeId, status: s.status, branch: s.branch })),
        };
      } finally {
        await core.execute('workflow.trigger', {
          id: workflow.id,
          kind: 'webhook',
          enabled: false,
          cron: '* * * * *',
          timezone: 'UTC',
        });
      }
    });
    await record(areas[6], async () => {
      markStep('install');
      await idle();
      const output = [];
      for (const id of ['chief-of-staff', 'dr-eggbot']) {
        const installed = await core.execute('catalog.install', { id });
        const agent = (await core.execute('agent.update', {
          id: installed.recordId,
          provider: provider!.id,
          model: currentModel,
        })) as Agent;
        const message = await completed(
          await send(
            agent,
            id === 'chief-of-staff'
              ? 'Plan a small team meeting tomorrow. Give three practical preparation actions; do not claim external actions.'
              : 'A small team often forgets to review release notes. Suggest one small experiment and one measurable success criterion. Do not claim it was run.',
          ),
        );
        output.push({ installed: id, reply: brief(message) });
      }
      return output;
    });
    if (!blocked) {
      await idle();
      const expected = core
        .snapshot()
        .messages.map((m) => ({ id: m.id, hash: digest(m.text), status: m.status }));
      check(expected.length > 0, 'No live history to reopen');
      triggers?.close();
      workflows?.close();
      routines?.close();
      depth?.close();
      runtime.close();
      await runtime.settle();
      await depth?.settle();
      core.store.close();
      writeFileSync(join(dir, 'history-check.json'), JSON.stringify(expected), { mode: 0o600 });
      const env = Object.fromEntries(
        Object.entries(process.env).filter(([key]) => !/(?:_API_KEY|_SECRET|_TOKEN)$/.test(key)),
      );
      currentStep = 'reopen';
      const child = execFileSync(
        process.execPath,
        ['--import', 'tsx', resolve('scripts/verify-live.ts'), '--check-history', dir],
        { encoding: 'utf8', env: { ...env, AGENTDESK_ENV_FILE: 'none' }, timeout: 30000 },
      );
      const restart = JSON.parse(child.trim());
      check(restart.status === 'PASS', 'History reopen failed');
      rows.push({ type: 'separate-process-history-reopen', ...restart });
      // Reopen a final read-only-style handle for uniform cleanup below; no queued work remains.
      core = new Core(new Store(dir));
      runtime = new Runtime(core);
      const basics = results.find((r) => r.area === 'basics');
      if (basics && basics.status === 'PASS') (basics.evidence as any).historyReopen = restart;
      check(
        transport.some((t) => t.eventStream),
        'No actual event-stream transport observed',
      );
    }
  } catch (e) {
    failedChecks.push((e as Error).message);
    results.push({
      area: currentStep === 'reopen' ? 'reopen' : 'runner',
      failureStep: currentStep,
      status: 'FAIL',
      evidence: { reason: redact((e as Error).message, secretValues), failure: safeFailure(e) },
    });
  } finally {
    triggers?.close();
    workflows?.close();
    routines?.close();
    depth?.close();
    runtime.close();
    await runtime.settle();
    await depth?.settle();
    try {
      core.store.close();
    } catch {
      /* Already closed for the separate-process history check. */
    }
    globalThis.fetch = nativeFetch;
    const report = {
      startedAt,
      finishedAt: new Date().toISOString(),
      sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      runId,
      isolatedState: '.agentdesk/live-verification/' + runId,
      scope:
        'Opt-in core/runtime integration with native live transport; no browser/UI acceptance inferred',
      status: failedChecks.length ? 'FAIL' : blocked ? 'STUB' : 'PASS',
      catalogAttempts: attempts,
      selectedModels: models.map((model) => ({ digest: digest(model), freeSuffix: true })),
      transport,
      results,
      observations: rows,
      securityReport: 'artifacts/round12/security.json',
      limitations: [
        'No paid routing or demo fallback',
        'No provider key in persisted configuration',
        'No remote/platform-log or device certification',
      ],
    };
    for (const area of areas)
      if (!results.some((r) => r.area === area))
        results.push({
          area,
          status: 'STUB',
          evidence: { reason: 'Runner setup did not complete; no live acceptance' },
        });
    const text = redact(JSON.stringify(report, null, 2) + '\n', secretValues);
    writeFileSync(reportPath, text, { mode: 0o600 });
    for (const result of results) console.log(`${result.area}: ${result.status}`);
    console.log(`Report: artifacts/round12/live.json; overall ${report.status}`);
    process.exitCode = report.status === 'PASS' ? 0 : report.status === 'STUB' ? 2 : 1;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv[2] === '--check-history' && process.argv[3]) {
    await historyCheck(resolve(process.argv[3]));
  } else {
    await main();
  }
}
