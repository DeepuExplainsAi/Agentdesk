import { createHash } from 'node:crypto';
import { workflowInputs } from '../shared/workflow-inputs';
import { expandGraph } from './workflow-expansion';
import { PublicError, publicMessage } from './public-error';
import type { Core } from './core';
import { uid } from './core';
import type { Runtime } from './runtime';
import { demoStream } from './runtime';
import type { Graph, Workflow, WorkflowRun, WorkflowNode, Agent, Delivery } from '../shared/types';
import { canvasGraphAllowed } from './canvas-limits';
export function validateGraph(graph: Graph, depth = 0) {
  if (depth > 3) throw new PublicError('Workflow nesting exceeds three levels');
  for (const n of graph.nodes)
    if (['loop', 'group'].includes(n.kind)) {
      if (!n.body) throw new PublicError('Group/loop requires a body graph');
      validateGraph(n.body, depth + 1);
    }
  expandGraph(graph);
  const ids = new Set(graph.nodes.map((n) => n.id));
  if (ids.size !== graph.nodes.length) throw new PublicError('Node IDs must be unique');
  const edges = new Set<string>();
  for (const e of graph.edges) {
    const from = graph.nodes.find((n) => n.id === e.from),
      to = graph.nodes.find((n) => n.id === e.to);
    if (!from || !to) throw new PublicError('Connection refers to a missing node');
    if (from.id === to.id) throw new PublicError('A node cannot connect to itself');
    if (e.type !== 'text') throw new PublicError('These nodes take text, not image or file');
    if (['note', 'output'].includes(from.kind) || ['note', 'trigger', 'prompt'].includes(to.kind))
      throw new PublicError('This node has no compatible port');
    if (from.kind === 'condition' && !e.branch) throw new PublicError('Choose a Yes or No branch');
    if (from.kind !== 'condition' && e.branch)
      throw new PublicError('Only condition nodes have branches');
    const key = [e.from, e.to, e.type, e.branch].join(':');
    if (edges.has(key)) throw new PublicError('Already connected');
    edges.add(key);
  }
}
export function topological(graph: Graph) {
  const result: WorkflowNode[] = [];
  const visited = new Set<string>(),
    visiting = new Set<string>();
  const walk = (n: WorkflowNode) => {
    if (visiting.has(n.id))
      throw new PublicError('Workflow graph cycles are invalid. Use a bounded Loop node instead.');
    if (visited.has(n.id)) return;
    visiting.add(n.id);
    for (const e of graph.edges.filter((e) => e.to === n.id)) {
      const from = graph.nodes.find((v) => v.id === e.from);
      if (from) walk(from);
    }
    visiting.delete(n.id);
    visited.add(n.id);
    result.push(n);
  };
  graph.nodes.filter((n) => n.kind !== 'note').forEach(walk);
  return result;
}
export function condition(input: string, check: string) {
  if (check === 'not-empty') return !!input.trim();
  if (check === 'empty') return !input.trim();
  const match = /^(contains|equals|not-contains):\s*(.+)$/i.exec(check.trim());
  if (!match)
    throw new PublicError(
      'Use contains: text, not-contains: text, equals: text, empty, or not-empty',
    );
  const found = input.toLowerCase().includes(match[2].toLowerCase());
  return match[1].toLowerCase() === 'contains'
    ? found
    : match[1].toLowerCase() === 'not-contains'
      ? !found
      : input.trim().toLowerCase() === match[2].toLowerCase();
}
export class Workflows {
  scheduled = false;
  closed = false;
  locks = new Set<string>();
  controllers = new Map<string, AbortController>();
  listener: () => void;
  constructor(
    readonly core: Core,
    readonly runtime: Runtime,
  ) {
    core.handlers.set('workflow.create', (input) => {
      const graph: Graph = input.graph || { nodes: [], edges: [] };
      validateGraph(graph);
      return core.store.put('workflows', {
        id: uid('workflow'),
        name: input.name,
        graph,
        revision: 0,
        paused: false,
        updatedAt: Date.now(),
      });
    });
    core.handlers.set('workflow.save', (input) => {
      validateGraph(input.graph);
      // AUD-04-007-B: the canvas caps (node, edge, serialized size and title) are applied before anything is stored.
      if (
        !canvasGraphAllowed({
          nodes: input.graph.nodes.length,
          edges: input.graph.edges.length,
          serializedBytes: Buffer.byteLength(JSON.stringify(input.graph)),
          title: input.name,
        })
      )
        throw new PublicError('Canvas is over its limits: up to 200 nodes, 400 edges and 1 MiB');
      const old = core.require<Workflow>('workflows', input.id);
      if (old.revision !== input.revision)
        throw new PublicError('Revision conflict. Reload the workflow before saving.');
      const next = { ...old, ...input, revision: old.revision + 1, updatedAt: Date.now() };
      core.store.transaction(() => {
        core.store.put('workflows', next);
        this.version(next, 'auto');
      });
      return next;
    });
    core.handlers.set('workflow.versions', ({ id }) => {
      core.require('workflows', id);
      return core.store
        .all<any>('versions')
        .filter((v) => v.workflowId === id)
        .sort((a, b) => b.createdAt - a.createdAt);
    });
    core.handlers.set('workflow.restore', ({ id, versionId, revision }) => {
      const w = core.require<Workflow>('workflows', id),
        v = core.require<any>('versions', versionId);
      if (w.revision !== revision) throw new PublicError('Revision conflict');
      if (v.workflowId !== id) throw new PublicError('Version belongs to another workflow');
      this.version(w, 'restore');
      return core.store.put('workflows', {
        ...w,
        graph: v.graph,
        revision: w.revision + 1,
        updatedAt: Date.now(),
      });
    });
    // DLT-ACT-019: runs drawer. Search and filter runs; stop-all reuses workflow.stop for each active run.
    core.handlers.set('workflow.runs.drawer.act', async (input: any) => {
      const nameOf = (workflowId: string) => {
        try {
          return core.require<any>('workflows', workflowId).name ?? '';
        } catch {
          return '';
        }
      };
      const matches = (run: WorkflowRun) => {
        if (input.workflowId && run.workflowId !== input.workflowId) return false;
        if (input.status && run.status !== input.status) return false;
        if (!input.query) return true;
        const q = String(input.query).toLowerCase();
        return [run.id, run.workflowId, nameOf(run.workflowId)].some((v) => String(v).toLowerCase().includes(q));
      };
      const runs = core.store.all<WorkflowRun>('runs').filter(matches);
      if (input.action === 'list')
        return {
          runs: runs.map((r) => ({ id: r.id, workflowId: r.workflowId, workflowName: nameOf(r.workflowId), status: r.status })),
        };
      const active = runs.filter((r) => r.status === 'running' || r.status === 'approval');
      for (const run of active) await core.execute('workflow.stop', { id: run.id });
      return { stopped: active.length };
    });
    core.handlers.set('workflow.delete', ({ id }) => {
      core.require('workflows', id);
      if (
        core.store
          .all<WorkflowRun>('runs')
          .some((r) => r.workflowId === id && ['running', 'approval'].includes(r.status))
      )
        throw new PublicError('Stop this workflow before deleting');
      core.store.remove('workflows', id);
      for (const v of core.store.all<any>('versions'))
        if (v.workflowId === id) core.store.remove('versions', v.id);
      return { ok: true };
    });
    core.handlers.set('workflow.run', ({ id, requestId, nodeId }) => {
      const w = core.require<Workflow>('workflows', id);
      const seen = core.store
        .all<WorkflowRun>('runs')
        .find((r) => r.workflowId === id && r.requestId === requestId);
      if (seen) {
        if (seen.targetNodeId !== nodeId)
          throw new PublicError('Request already used for another workflow scope');
        return seen;
      }
      if (
        core.store
          .all<WorkflowRun>('runs')
          .some((r) => r.workflowId === id && ['running', 'approval'].includes(r.status))
      )
        throw new PublicError('A run is already open');
      validateGraph(w.graph);
      if (!w.graph.nodes.some((n) => n.kind !== 'note')) throw new PublicError('Add a step first');
      const expanded = expandGraph(w.graph);
      topological(expanded);
      const sourceGraphDigest = createHash('sha256').update(JSON.stringify(expanded)).digest('hex');
      let execution = expanded;
      let initialInput: string | undefined;
      if (nodeId) {
        const node = expanded.nodes.find((row) => row.id === nodeId);
        if (!node || !['trigger', 'prompt', 'agent', 'model', 'output'].includes(node.kind))
          throw new PublicError('Choose a runnable step');
        const history = core.store
          .all<WorkflowRun>('runs')
          .filter(
            (row) =>
              row.workflowId === id &&
              row.status === 'done' &&
              (row.sourceGraphDigest === sourceGraphDigest ||
                (!row.sourceGraphDigest && JSON.stringify(row.graph) === JSON.stringify(expanded))),
          )
          .sort((a, b) => b.createdAt - a.createdAt);
        const incoming = expanded.edges.filter((edge) => edge.to === nodeId);
        const inputs = workflowInputs(incoming, history);
        if (inputs.missing)
          throw new PublicError('Run preceding steps for the current graph first');
        if (incoming.length && !inputs.eligible.length)
          throw new PublicError('This step has no eligible preceding branch');
        initialInput = inputs.eligible.join('\n\n');
        if (initialInput.length > 100000)
          throw new PublicError('Step input exceeds the workflow text limit');
        execution = { nodes: [structuredClone(node)], edges: [] };
      }
      const run: WorkflowRun = {
        id: uid('run'),
        workflowId: id,
        targetNodeId: nodeId,
        initialInput,
        sourceGraphDigest,
        graph: structuredClone(execution),
        status: 'running',
        steps: [],
        createdAt: Date.now(),
        requestId,
      };
      core.store.transaction(() => {
        this.version(w, 'run');
        core.store.put('runs', run);
      });
      this.schedule();
      return run;
    });
    core.handlers.set('workflow.retry', ({ id }) => {
      const run = core.require<any>('runs', id);
      if (run.status !== 'failed') throw new PublicError('Only failed runs can retry failed steps');
      const next = {
        ...run,
        status: 'running',
        error: undefined,
        attempt: (run.attempt || 0) + 1,
        steps: run.steps.filter((s: any) => s.status === 'done' || s.status === 'skipped'),
      };
      core.store.put('runs', next);
      this.schedule();
      return next;
    });
    core.handlers.set('workflow.stop', ({ id }) => {
      const run = core.require<WorkflowRun>('runs', id);
      if (!['running', 'approval'].includes(run.status))
        throw new PublicError('This run has finished');
      this.controllers.get(id)?.abort();
      // AUD-04-088-B: a step still running or waiting for approval ends as stopped; finished steps keep their state.
      for (const step of run.steps) {
        if (step.status === 'running' || step.status === 'approval') step.status = 'stopped';
        if (step.deliveryId) {
          const d = core.getDelivery(step.deliveryId);
          if (d.status === 'running') core.onInterrupt?.(d.agentId, d.conversationId);
          else if (['queued', 'held'].includes(d.status))
            core.delivery({ ...d, status: 'stopped' });
        }
      }
      return core.store.put('runs', { ...run, status: 'stopped' });
    });
    core.handlers.set('workflow.decide', ({ id, nodeId, approved }) => {
      const run = core.require<WorkflowRun>('runs', id);
      const step = run.steps.find((s) => s.nodeId === nodeId);
      if (run.status !== 'approval' || step?.status !== 'approval')
        throw new PublicError('This approval is no longer pending');
      step.status = approved ? 'done' : 'skipped';
      run.status = approved ? 'running' : 'stopped';
      core.store.put('runs', run);
      this.schedule();
      return run;
    });
    this.listener = () => this.schedule();
    core.events.on('change', this.listener);
    this.schedule();
  }
  version(w: Workflow, kind: string) {
    const versions = this.core.store
      .all<any>('versions')
      .filter((v) => v.workflowId === w.id)
      .sort((a, b) => b.createdAt - a.createdAt);
    if (kind === 'auto' && versions[0] && Date.now() - versions[0].createdAt < 300000) return;
    this.core.store.put('versions', {
      id: uid('version'),
      workflowId: w.id,
      revision: w.revision,
      kind,
      graph: structuredClone(w.graph),
      createdAt: Date.now(),
    });
    const all = this.core.store
      .all<any>('versions')
      .filter((v) => v.workflowId === w.id)
      .sort((a, b) => b.createdAt - a.createdAt);
    for (const v of all.slice(50)) this.core.store.remove('versions', v.id);
  }
  schedule() {
    if (this.scheduled || this.closed) return;
    this.scheduled = true;
    queueMicrotask(() => {
      this.scheduled = false;
      for (const run of this.core.store.all<WorkflowRun>('runs'))
        if (run.status === 'running' && !this.locks.has(run.id)) {
          this.locks.add(run.id);
          void this.advance(run.id).finally(() => this.locks.delete(run.id));
        }
    });
  }
  async advance(id: string) {
    const c = this.core;
    let run = c.require<WorkflowRun>('runs', id);
    let mutated = false;
    try {
      for (const node of topological(run.graph)) {
        if (this.closed) return;
        run = c.require<WorkflowRun>('runs', id);
        if (run.status !== 'running') return;
        let step = run.steps.find((s) => s.nodeId === node.id);
        if (step?.status === 'running' && step.deliveryId) {
          const d = c.getDelivery(step.deliveryId);
          if (['queued', 'held', 'running'].includes(d.status)) return;
          if (d.status !== 'complete') throw new PublicError(d.error || 'Agent step stopped');
          step.status = 'done';
          step.output =
            c.snapshot().messages.find((m) => m.deliveryId === d.id && m.role === 'assistant')
              ?.text || '';
          c.store.put('runs', run);
          mutated = true;
        } else if (step?.status === 'running' && !this.controllers.has(id)) {
          throw new PublicError('Model step was interrupted by a restart. Start a new run.');
        }
        if (step) continue;
        const incoming = run.graph.edges.filter((e) => e.to === node.id);
        if (incoming.some((e) => !run.steps.some((s) => s.nodeId === e.from))) return;
        const eligible = incoming.filter((e) => {
          const s = run.steps.find((s) => s.nodeId === e.from)!;
          return s.status === 'done' && (!e.branch || s.branch === e.branch);
        });
        const input = incoming.length
          ? eligible.map((e) => run.steps.find((s) => s.nodeId === e.from)!.output).join('\n\n')
          : run.targetNodeId === node.id
            ? run.initialInput || ''
            : '';
        step = { nodeId: node.id, status: 'done', output: '', input };
        run.steps.push(step);
        if (incoming.length && !eligible.length) {
          step.status = 'skipped';
          c.store.put('runs', run);
          mutated = true;
          continue;
        }
        if (node.sourceKey && ['agent', 'model'].includes(node.kind)) {
          const agent = node.agentId ? c.store.get<Agent>('agents', node.agentId) : undefined;
          const context = agent && {
            provider: agent.provider,
            model: agent.model,
            effort: agent.effort,
            instructions: agent.instructions,
            compactReplies: agent.compactReplies,
            replyFormat: agent.replyFormat,
            memories: c.store.all<any>('memories').filter((m) => m.agentId === agent.id),
            skills: c.store
              .all<any>('skills')
              .filter((s) => s.enabled && s.agentIds.includes(agent.id)),
            shared: c.store.get<any>('settings', 'preferences')?.sharedInstructions,
            providerState: c.store.get('providers', agent.provider),
            credentialRevision: c.store.get('secrets', 'provider-' + agent.provider),
          };
          step.inputSignature = createHash('sha256')
            .update(JSON.stringify({ source: node.sourceKey, text: node.text, input, context }))
            .digest('hex');
          const cached = run.steps.find(
            (old) =>
              old !== step && old.status === 'done' && old.inputSignature === step!.inputSignature,
          );
          if (cached) {
            step.output = cached.output;
            step.cachedFrom = cached.nodeId;
            c.trace('workflow.reused-valid-answer', node.id);
            c.store.put('runs', run);
            mutated = true;
            continue;
          }
          c.trace('workflow.fresh-input-execution', node.id);
        }
        switch (node.kind) {
          case 'trigger':
          case 'prompt':
            step.output = node.text || 'Manual trigger';
            break;
          case 'condition':
            step.output = input;
            step.branch = condition(input, node.check || node.text) ? 'yes' : 'no';
            break;
          case 'approval':
            step.status = 'approval';
            step.output = input;
            run.status = 'approval';
            c.store.put('runs', run);
            c.changed();
            return;
          case 'asset':
            // AUD-01-089: a static asset node outputs its configured asset reference.
            if (!node.text.trim()) throw new PublicError('Add the asset reference for this step');
            step.output = node.text;
            break;
          case 'image':
            // AUD-01-089: the image generator needs a live image provider; none is connected in this build.
            throw new PublicError('Image generation needs a connected image provider; none is connected');
          case 'output':
            step.output = node.outputMode
              ? node.text.trim()
                ? node.text
                : input
              : [node.text, input].filter(Boolean).join('\n\n');
            break;
          case 'agent': {
            if (!node.agentId) throw new PublicError('Choose an agent for this step');
            // DLT-FEAT-10: an isolated-thread node runs in its own thread, one per workflow node.
            const owner = c.store.get<any>('workflows', run.workflowId);
            const isolated = (owner?.isolatedThreadNodes ?? []).includes(node.id);
            let threadId: string | undefined;
            if (isolated) {
              threadId = `wf-thread-${run.workflowId}-${node.id}`;
              if (!c.store.get<any>('threads', threadId))
                c.store.put('threads', {
                  id: threadId,
                  agentId: node.agentId,
                  name: `Workflow thread: ${owner?.name ?? 'Workflow'} / ${node.name}`,
                  workflowThread: true,
                  archived: false,
                  createdAt: Date.now(),
                });
            }
            const d = c.enqueue({
              agentId: node.agentId,
              conversationId: threadId,
              text: [node.text, input].filter(Boolean).join('\n\n') || 'Continue the workflow',
              clientMessageId: `${run.id}-${node.id}-${(run as any).attempt || 0}`.slice(0, 120),
              sender: 'workflow',
            });
            step.status = 'running';
            step.deliveryId = d.id;
            c.store.put('runs', run);
            c.changed();
            return;
          }
          case 'model': {
            if (!node.agentId)
              throw new PublicError('Choose an agent whose model this step should use');
            const stored = c.require<Agent>('agents', node.agentId);
            const a = this.runtime.resolveAgent?.(stored) || stored;
            const controller = new AbortController();
            this.controllers.set(id, controller);
            step.status = 'running';
            c.store.put('runs', run);
            c.changed();
            let output = '';
            try {
              const prompt = [node.text, input].filter(Boolean).join('\n\n');
              if (a.provider === 'demo')
                await demoStream(a, prompt, (t) => (output += t), controller.signal);
              else if (this.runtime.external)
                await this.runtime.external(
                  a,
                  {
                    id: uid('delivery'),
                    agentId: a.id,
                    conversationId: run.id,
                    clientMessageId: run.id,
                    text: prompt,
                    status: 'running',
                    queueOrder: 0,
                    createdAt: Date.now(),
                    lane: 'task',
                  } as Delivery,
                  (t) => (output += t),
                  controller.signal,
                );
              else throw new PublicError('Provider not ready');
            } finally {
              this.controllers.delete(id);
            }
            const current = c.require<WorkflowRun>('runs', id);
            if (current.status === 'stopped') return;
            step.status = 'done';
            step.output = output;
            break;
          }
        }
        c.store.put('runs', run);
        mutated = true;
      }
      run = c.require<WorkflowRun>('runs', id);
      if (run.status === 'running') c.store.put('runs', { ...run, status: 'done' });
      mutated = true;
    } catch (e: any) {
      run = c.require<WorkflowRun>('runs', id);
      if (run.status !== 'stopped') {
        const step = run.steps.at(-1);
        if (step) step.status = 'failed';
        c.store.put('runs', { ...run, status: 'failed', error: publicMessage(e) });
        mutated = true;
      }
    } finally {
      if (mutated) c.changed();
    }
  }
  close() {
    this.closed = true;
    this.core.events.off('change', this.listener);
    for (const controller of this.controllers.values()) controller.abort();
  }
}
