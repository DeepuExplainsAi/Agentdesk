import { label as displayLabel } from '../i18n';
import { workflowInputs } from '../../shared/workflow-inputs';
import { t as tr, label } from '../i18n';
import { WorkflowTriggerSettings } from './Integrations';
import {
  createSignal,
  createMemo,
  createEffect,
  on,
  onCleanup,
  onMount,
  For,
  Show,
} from 'solid-js';
import type { Graph, Workflow, WorkflowNode, WorkflowRun } from '../../shared/types';
import { snapshot, refresh, act, command, notify } from '../api';
import Icon, { type IconName } from './Icon';
import { IconButton, Badge, Modal, Field } from './UI';
const kinds: {
  kind: WorkflowNode['kind'];
  icon: IconName;
  name: string;
  hint: string;
  color: string;
}[] = [
  {
    kind: 'trigger',
    icon: 'zap',
    name: 'Trigger',
    hint: 'Give your workflow a starting point',
    color: 'var(--color-c8af76)',
  },
  {
    kind: 'prompt',
    icon: 'file',
    name: 'Prompt',
    hint: 'Set the scene with a little context',
    color: 'var(--color-a89dc9)',
  },
  {
    kind: 'agent',
    icon: 'bot',
    name: 'Agent',
    hint: 'Let a teammate take the next step',
    color: 'var(--color-b89ed8)',
  },
  {
    kind: 'model',
    icon: 'sparkles',
    name: 'Model',
    hint: 'Generate a reply without tools',
    color: 'var(--color-89aac6)',
  },
  {
    kind: 'condition',
    icon: 'branch',
    name: 'Condition',
    hint: 'Choose a path based on the result',
    color: 'var(--color-c39380)',
  },
  {
    kind: 'approval',
    icon: 'shield',
    name: 'Approval',
    hint: 'Pause for a human perspective',
    color: 'var(--color-b3a078)',
  },
  {
    kind: 'output',
    icon: 'send',
    name: 'Output',
    hint: 'Bring it all together',
    color: 'var(--color-8cb49c)',
  },
  {
    kind: 'loop',
    name: 'Loop',
    icon: 'refresh',
    color: 'var(--accent)',
    hint: 'Repeat a bounded body graph up to 10 times.',
  },
  {
    kind: 'group',
    name: 'Group',
    icon: 'folder',
    color: 'var(--accent)',
    hint: 'Run a nested body graph.',
  },
  {
    kind: 'note',
    icon: 'edit',
    name: 'Note',
    hint: 'Leave a thought on the canvas',
    color: 'var(--color-b5a46d)',
  },
];
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const blank: Graph = { nodes: [], edges: [] };
export function downloadJSON(name: string, value: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Workflows() {
  const [triggersOpen, setTriggersOpen] = createSignal(false);
  const [id, setId] = createSignal('');
  const [graph, setGraph] = createSignal<Graph>(clone(blank));
  const [name, setName] = createSignal('Untitled workflow');
  const [revision, setRevision] = createSignal(0);
  const [selected, setSelected] = createSignal('');
  const [add, setAdd] = createSignal(false);
  const [zoom, setZoom] = createSignal(0.85);
  const [pan, setPan] = createSignal({ x: 40, y: 60 });
  const [tool, setTool] = createSignal('select');
  const [source, setSource] = createSignal<{ id: string; branch?: 'yes' | 'no' }>();
  const [saving, setSaving] = createSignal(false);
  const [dirty, setDirty] = createSignal(false);
  const [error, setError] = createSignal('');
  const [versions, setVersions] = createSignal<any[] | undefined>();
  const [undo, setUndo] = createSignal<Graph[]>([]);
  const [redo, setRedo] = createSignal<Graph[]>([]);
  const [showRuns, setShowRuns] = createSignal(false);
  const [newDialog, setNewDialog] = createSignal(false);
  const [nodeQuery, setNodeQuery] = createSignal('');
  const [requesting, setRequesting] = createSignal(false);
  const [clock, setClock] = createSignal(Date.now());
  onMount(() => {
    const interval = setInterval(() => setClock(Date.now()), 1000);
    onCleanup(() => clearInterval(interval));
  });
  const notified = new Set(
    (snapshot()?.runs || []).filter((run) => run.status === 'done').map((run) => run.id),
  );
  createEffect(() => {
    for (const result of snapshot()?.runs || []) {
      if (result.status !== 'done' || notified.has(result.id)) continue;
      notified.add(result.id);
      if (result.workflowId !== workflow()?.id) continue;
      for (const node of result.graph.nodes.filter(
        (node) => node.kind === 'output' && node.outputMode === 'notification',
      )) {
        const output = result.steps.find(
          (step) => step.nodeId === node.id && step.status === 'done',
        );
        if (output) notify((node.outputTitle || node.name) + ': ' + output.output);
      }
    }
  });
  let timer: ReturnType<typeof setTimeout> | undefined,
    savePromise: Promise<void> | undefined,
    viewport!: HTMLDivElement,
    file!: HTMLInputElement;
  const workflow = () =>
    snapshot()?.workflows.find((w) => w.id === (id() || snapshot()?.workflows[0]?.id));
  const runs = () =>
    snapshot()
      ?.runs.filter((r) => r.workflowId === workflow()?.id)
      .sort((a, b) => b.createdAt - a.createdAt) || [];
  const run = () => runs()[0];
  const currentWorkflowId = createMemo(() => workflow()?.id);
  const isRunning = () => !!run() && ['running', 'approval'].includes(run()!.status);
  createEffect(
    on(currentWorkflowId, (_id) => {
      const w = workflow();
      if (w) {
        setId(w.id);
        setGraph(clone(w.graph));
        setRevision(w.revision);
        setName(w.name);
        setDirty(false);
        setError('');
        setSelected('');
        setUndo([]);
        setRedo([]);
      } else {
        setGraph(clone(blank));
      }
    }),
  );
  async function flush(): Promise<void> {
    clearTimeout(timer);
    if (savePromise) {
      await savePromise;
      if (dirty()) return flush();
      return;
    }
    const w = workflow();
    if (!dirty() || !w) return;
    const copy = clone(graph()),
      title = name(),
      base = revision();
    setDirty(false);
    setSaving(true);
    setError('');
    savePromise = (async () => {
      try {
        const saved = await command<Workflow>('workflow.save', {
          id: w.id,
          name: title,
          revision: base,
          graph: copy,
        });
        setRevision(saved.revision);
      } catch (e: any) {
        setError(e.message);
        if (/revision|conflict|changed/i.test(e.message)) {
          await refresh();
          const latest = snapshot()?.workflows.find((v) => v.id === w.id);
          if (latest) {
            setGraph(clone(latest.graph));
            setRevision(latest.revision);
            setName(latest.name);
          }
          setDirty(false);
        } else setDirty(true);
        throw e;
      } finally {
        setSaving(false);
        savePromise = undefined;
      }
    })();
    return savePromise;
  }
  function schedule() {
    setDirty(true);
    clearTimeout(timer);
    timer = setTimeout(() => void flush().catch(() => {}), 400);
  }
  function mutate(fn: (g: Graph) => void, history = true) {
    if (!workflow()) return;
    if (history) {
      setUndo((v) => [...v.slice(-99), clone(graph())]);
      setRedo([]);
    }
    setGraph((g) => {
      const next = clone(g);
      fn(next);
      return next;
    });
    schedule();
  }
  function updateNode(nodeId: string, fields: Partial<WorkflowNode>) {
    mutate((g) => {
      const n = g.nodes.find((n) => n.id === nodeId);
      if (n) Object.assign(n, fields);
    });
  }
  function addNode(kind: WorkflowNode['kind']) {
    const pos = graph().nodes.length;
    const node: WorkflowNode = {
      id: 'node-' + crypto.randomUUID(),
      kind,
      name: kinds.find((k) => k.kind === kind)!.name,
      x: Math.round((90 + (pos % 3) * 290) / 8) * 8,
      y: Math.round((90 + Math.floor(pos / 3) * 280) / 8) * 8,
      text: kind === 'trigger' ? 'Start when I run this workflow' : '',
      ...(kind === 'output' ? { outputMode: 'result' as const } : {}),
      ...(['loop', 'group'].includes(kind)
        ? {
            iterations: 2,
            body: {
              nodes: [
                {
                  id: crypto.randomUUID(),
                  kind: 'output' as const,
                  name: 'Body output',
                  x: 0,
                  y: 0,
                  text: 'Group body',
                },
              ],
              edges: [],
            },
          }
        : {}),
      ...(['agent', 'model'].includes(kind) && snapshot()?.agents[0]
        ? { agentId: snapshot()!.agents[0].id }
        : {}),
    };
    mutate((g) => g.nodes.push(node));
    setSelected(node.id);
    setAdd(false);
  }
  function template() {
    const a = snapshot()?.agents[0];
    const nodes: WorkflowNode[] = [
      {
        id: 'node-' + crypto.randomUUID(),
        kind: 'prompt',
        name: 'A spark of an idea',
        x: 60,
        y: 160,
        text: 'Draft a practical three-step plan for a small project.',
      },
      {
        id: 'node-' + crypto.randomUUID(),
        kind: 'model',
        name: 'Think it through',
        x: 360,
        y: 160,
        text: 'Turn this idea into a useful plan.',
        agentId: a?.id,
      },
      {
        id: 'node-' + crypto.randomUUID(),
        kind: 'approval',
        name: 'A human perspective',
        x: 660,
        y: 160,
        text: 'Does this plan feel right?',
      },
      {
        id: 'node-' + crypto.randomUUID(),
        kind: 'output',
        name: 'Ready for what’s next',
        x: 960,
        y: 160,
        text: 'Here is the approved plan.',
      },
    ];
    mutate((g) => {
      g.nodes = nodes;
      g.edges = nodes.slice(1).map((n, i) => ({
        id: 'edge-' + crypto.randomUUID(),
        from: nodes[i].id,
        to: n.id,
        type: 'text',
      }));
    });
    setZoom(0.65);
    setPan({ x: 25, y: 100 });
  }
  function connect(target: string) {
    if (!source()) {
      notify(tr('m66b978f7173c'));
      return;
    }
    if (source()!.id === target) {
      notify(tr('m64c9ae912031'));
      return;
    }
    if (
      graph().edges.some(
        (e) => e.from === source()!.id && e.to === target && e.branch === source()!.branch,
      )
    ) {
      notify(tr('mbe03b81f11cb'));
      return;
    }
    mutate((g) =>
      g.edges.push({
        id: 'edge-' + crypto.randomUUID(),
        from: source()!.id,
        to: target,
        type: 'text',
        branch: source()!.branch,
      }),
    );
    setSource(undefined);
  }
  function drag(e: PointerEvent, node: WorkflowNode) {
    if (
      node.locked ||
      e.button !== 0 ||
      (e.target as HTMLElement).closest('button,input,textarea,select')
    )
      return;
    e.preventDefault();
    e.stopPropagation();
    const start = { x: e.clientX, y: e.clientY, nx: node.x, ny: node.y };
    let moved = false;
    const move = (event: PointerEvent) => {
      if (!moved) {
        setUndo((v) => [...v.slice(-99), clone(graph())]);
        moved = true;
      }
      const x = Math.round((start.nx + (event.clientX - start.x) / zoom()) / 8) * 8,
        y = Math.round((start.ny + (event.clientY - start.y) / zoom()) / 8) * 8;
      setGraph((g) => ({
        ...g,
        nodes: g.nodes.map((n) =>
          n.id === node.id
            ? {
                ...n,
                x: Math.max(-10000, Math.min(20000, x)),
                y: Math.max(-10000, Math.min(20000, y)),
              }
            : n,
        ),
      }));
    };
    const up = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      if (moved) schedule();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  }
  function panCanvas(e: PointerEvent) {
    if (e.target !== e.currentTarget || e.button !== 0) return;
    setSelected('');
    setAdd(false);
    if (tool() !== 'pan') return;
    const start = { x: e.clientX, y: e.clientY, ...{ pan: pan() } };
    const move = (p: PointerEvent) =>
      setPan({ x: start.pan.x + p.clientX - start.x, y: start.pan.y + p.clientY - start.y });
    const up = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  }
  function undoGraph() {
    if (!undo().length) return;
    setRedo((v) => [...v, clone(graph())]);
    setGraph(undo().at(-1)!);
    setUndo((v) => v.slice(0, -1));
    schedule();
  }
  function redoGraph() {
    if (!redo().length) return;
    setUndo((v) => [...v, clone(graph())]);
    setGraph(redo().at(-1)!);
    setRedo((v) => v.slice(0, -1));
    schedule();
  }
  async function create(title = 'Untitled workflow', importGraph?: Graph) {
    try {
      await flush();
    } catch {
      return;
    }
    const w = await act<Workflow>('workflow.create', { name: title, graph: importGraph });
    if (w) {
      setId(w.id);
      setNewDialog(false);
    }
  }
  const nodeRun = (nodeId: string) =>
    runs().find((run) => run.graph.nodes.some((node) => node.id === nodeId));
  const nodeStatus = (nodeId: string) =>
    nodeRun(nodeId)?.steps.find((step) => step.nodeId === nodeId);
  const nodePhase = (nodeId: string) => {
    const run = nodeRun(nodeId),
      step = nodeStatus(nodeId);
    if (!run) return '';
    if (run.status === 'stopped') return 'stopped';
    if (step?.deliveryId && step.status === 'running') {
      const delivery = snapshot()?.deliveries.find((delivery) => delivery.id === step.deliveryId);
      if (delivery && ['queued', 'held'].includes(delivery.status)) return 'queued';
    }
    return step?.status || (run.status === 'running' ? 'queued' : '');
  };
  // A missing direct result is known locally. The server still authoritatively
  // validates the saved graph digest and branch scope before accepting a step.
  const hasPrecedingResults = (nodeId: string) => {
    const incoming = graph().edges.filter((edge) => edge.to === nodeId);
    const inputs = workflowInputs(
      incoming,
      runs().filter((run) => run.status === 'done'),
    );
    return !incoming.length || (!inputs.missing && inputs.eligible.length > 0);
  };
  async function runWorkflow(nodeId?: string) {
    if (requesting() || isRunning()) return;
    const id = workflow()?.id;
    if (!id) return;
    setRequesting(true);
    try {
      await flush();
      const result = await act('workflow.run', { id, requestId: crypto.randomUUID(), nodeId });
      if (result && workflow()?.id === id && !nodeId) setShowRuns(true);
    } catch {
      // flush retains its visible error/draft; act reports command failures.
    } finally {
      setRequesting(false);
    }
  }
  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify(tr('r16WorkflowCopied'));
    } catch {
      notify(tr('r16WorkflowCopyFailed'));
    }
  }
  async function togglePaused() {
    if (requesting()) return;
    const id = workflow()?.id;
    if (!id) return;
    setRequesting(true);
    try {
      await flush();
      if (workflow()?.id !== id) return;
      const saved = await act<Workflow>('workflow.save', {
        id,
        name: name(),
        graph: clone(graph()),
        revision: revision(),
        paused: !workflow()!.paused,
      });
      if (saved && workflow()?.id === id) setRevision(saved.revision);
    } catch {
      /* Existing autosave error remains visible. */
    } finally {
      setRequesting(false);
    }
  }
  function focusNode(node: WorkflowNode) {
    setSelected(node.id);
    setPan({ x: viewport.clientWidth / 2 - (node.x + 122) * zoom(), y: 70 - node.y * zoom() });
  }
  const keyboard = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).matches('input,textarea,select')) return;
    if (e.key === 'Escape') {
      setSource(undefined);
      setSelected('');
      setAdd(false);
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
      e.preventDefault();
      e.shiftKey ? redoGraph() : undoGraph();
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && selected()) {
      const n = graph().nodes.find((n) => n.id === selected());
      if (n && !n.locked) {
        mutate((g) => {
          g.nodes = g.nodes.filter((n) => n.id !== selected());
          g.edges = g.edges.filter((e) => e.from !== selected() && e.to !== selected());
        });
        setSelected('');
      }
    }
  };
  document.addEventListener('keydown', keyboard);
  onCleanup(() => {
    document.removeEventListener('keydown', keyboard);
    clearTimeout(timer);
    void flush().catch(() => {});
  });
  return (
    <div class="workflow-page">
      <header class="workflow-header">
        <div>
          <span class="workflow-icon">
            <Icon name="workflow" size="var(--size-18px)" />
          </span>
          <select
            aria-label={tr('m8d5f02899560')}
            value={workflow()?.id || ''}
            onChange={async (e) => {
              const next = e.currentTarget.value;
              try {
                await flush();
                setId(next);
              } catch {}
            }}
          >
            <Show when={!workflow()}>
              <option value="">{tr('m1d7e20185b75')}</option>
            </Show>
            <For each={[...new Set(snapshot()?.workflows.map((w) => w.folder || '') || [])]}>
              {(folder) => (
                <optgroup label={folder || tr('md64dc9ae400c')}>
                  <For each={snapshot()?.workflows.filter((w) => (w.folder || '') === folder)}>
                    {(w) => (
                      <option value={w.id} selected={w.id === workflow()?.id}>
                        {w.name}
                      </option>
                    )}
                  </For>
                </optgroup>
              )}
            </For>
          </select>
          <Show when={workflow()}>
            <button class="subtle small" onClick={() => setTriggersOpen(true)}>
              {tr('me62f2148a64d')}
            </button>
          </Show>
          <Show when={triggersOpen() && workflow()}>
            <WorkflowTriggerSettings id={workflow()!.id} onClose={() => setTriggersOpen(false)} />
          </Show>
          <Show when={workflow()}>
            <input
              class="workflow-name"
              aria-label={tr('m43d40c5c912a')}
              value={name()}
              onInput={(e) => {
                setName(e.currentTarget.value);
                schedule();
              }}
            />
            <span class="save-state">
              {saving() ? tr('m23e39291d613') : dirty() ? tr('m6250d5725dda') : tr('mfc2f5a475297')}
            </span>
          </Show>
        </div>
        <div>
          <IconButton icon="plus" label={tr('m750c4da495f2')} onClick={() => setNewDialog(true)} />
          <IconButton
            icon="download"
            label={tr('m5342fe86a5c4')}
            disabled={!workflow()}
            onClick={() =>
              downloadJSON(name() + '.json', { version: 1, name: name(), graph: graph() })
            }
          />
          <IconButton icon="folder" label={tr('m185772fdfdfd')} onClick={() => file.click()} />
          <IconButton
            icon="clock"
            label={tr('ma6df11e706c5')}
            disabled={!workflow()}
            onClick={async () =>
              setVersions(await act('workflow.versions', { id: workflow()!.id }))
            }
          />
          <Show when={workflow()}>
            <button
              class="subtle small"
              disabled={requesting()}
              aria-pressed={!workflow()!.paused}
              onClick={() => void togglePaused()}
            >
              {workflow()!.paused ? tr('r16WorkflowPaused') : tr('r16WorkflowActive')}
            </button>
          </Show>
          <button class="subtle small" onClick={() => setShowRuns(!showRuns())}>
            <Icon name="usage" size="var(--size-12px)" />
            {tr('m7dee6c3293e6')}
            {runs().length}
          </button>
          <Show
            when={isRunning()}
            fallback={
              <button
                class="primary small"
                disabled={!workflow() || !graph().nodes.length || saving() || requesting()}
                onClick={() => void runWorkflow()}
              >
                <Icon name="play" size="var(--size-13px)" />
                {tr('m89bbf828d17d')}
              </button>
            }
          >
            <button class="subtle" onClick={() => void act('workflow.stop', { id: run()!.id })}>
              <Icon name="stop" size="var(--size-12px)" />
              {tr('mb7ec68a21ea3')}
            </button>
          </Show>
        </div>
      </header>
      <Show when={error()}>
        <div class="workflow-error" role="alert">
          {error()}
          <button
            onClick={() => {
              const w = workflow();
              if (w) {
                setGraph(clone(w.graph));
                setRevision(w.revision);
                setName(w.name);
                setDirty(false);
                setError('');
              }
            }}
          >
            {tr('m3c845b491776')}
          </button>
        </div>
      </Show>
      <Show when={workflow()}>
        <div class="workflow-node-search">
          <input
            type="search"
            aria-label={tr('r16WorkflowSearchNodes')}
            value={nodeQuery()}
            onInput={(event) => setNodeQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setNodeQuery('');
            }}
          />
          <Show when={nodeQuery().trim()}>
            <div role="list" class="workflow-node-search-results">
              <For
                each={graph().nodes.filter((node) =>
                  `${node.name} ${node.text}`
                    .toLowerCase()
                    .includes(nodeQuery().trim().toLowerCase()),
                )}
              >
                {(node) => (
                  <button
                    onClick={() => {
                      focusNode(node);
                      setNodeQuery('');
                    }}
                  >
                    {node.name}
                  </button>
                )}
              </For>
            </div>
          </Show>
        </div>
      </Show>
      <div class="workflow-body">
        <div class="workflow-canvas-layout">
          <div
            class={`workflow-viewport ${tool()}`}
            ref={viewport}
            onPointerDown={panCanvas}
            onWheel={(e) => {
              if ((e.target as HTMLElement).closest('textarea,input,select')) return;
              e.preventDefault();
              if (e.ctrlKey || e.metaKey)
                setZoom((v) => Math.min(2, Math.max(0.25, v - e.deltaY * 0.002)));
              else setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
            }}
          >
            <Show
              when={workflow()}
              fallback={
                <div class="workflow-template-chooser">
                  <h1>{tr('m8e9184c3b766')}</h1>
                  <div class="workflow-template-grid">
                    <For
                      each={[
                        'Morning brief',
                        'Answer new issues',
                        'Weekly report',
                        'Price watch',
                        'Post with a picture',
                        'Blank canvas',
                      ]}
                    >
                      {(title, i) => (
                        <button
                          class="workflow-template-card"
                          disabled={[
                            'Answer new issues',
                            'Price watch',
                            'Post with a picture',
                          ].includes(title)}
                          title={
                            ['Answer new issues', 'Price watch', 'Post with a picture'].includes(
                              title,
                            )
                              ? tr('me040eb3ce9b5')
                              : undefined
                          }
                          onClick={() =>
                            title === 'Blank canvas'
                              ? void create('Untitled workflow')
                              : [
                                    'Answer new issues',
                                    'Price watch',
                                    'Post with a picture',
                                  ].includes(title)
                                ? notify(tr('m5f16e1a3c2bd'))
                                : void create(title, {
                                    nodes: [
                                      {
                                        id: 'prompt',
                                        kind: 'prompt',
                                        name: title,
                                        x: 60,
                                        y: 160,
                                        text:
                                          title === 'Morning brief'
                                            ? 'Summarize the notes I provide. No live news tools are connected.'
                                            : 'Draft a weekly report from the notes I provide.',
                                      },
                                      {
                                        id: 'model',
                                        kind: 'model',
                                        name: 'Draft summary',
                                        text: 'Summarize the supplied notes.',
                                        x: 360,
                                        y: 160,
                                        agentId: snapshot()?.agents[0]?.id,
                                      },
                                      {
                                        id: 'output',
                                        kind: 'output',
                                        name: 'Review result',
                                        text: 'Summary ready for review.',
                                        x: 660,
                                        y: 160,
                                      },
                                    ],
                                    edges: [
                                      { id: 'a', from: 'prompt', to: 'model', type: 'text' },
                                      { id: 'b', from: 'model', to: 'output', type: 'text' },
                                    ],
                                  })
                          }
                        >
                          <div class={`template-diagram diagram-${i()}`}>
                            <Show
                              when={title !== 'Blank canvas'}
                              fallback={<Icon name="plus" size="var(--size-20px)" />}
                            >
                              <svg class="template-flow" viewBox="0 0 280 110" aria-hidden="true">
                                <Show
                                  when={i() === 1 || i() === 4}
                                  fallback={
                                    <>
                                      <path d="M58 55H112M164 55H218" />
                                      <rect
                                        class="flow-input"
                                        x="8"
                                        y="35"
                                        width="50"
                                        height="40"
                                        rx="4"
                                      />
                                      <rect
                                        class="flow-agent"
                                        x="112"
                                        y="30"
                                        width="52"
                                        height="50"
                                        rx="4"
                                      />
                                      <rect
                                        class="flow-output"
                                        x="218"
                                        y="35"
                                        width="50"
                                        height="40"
                                        rx="4"
                                      />
                                    </>
                                  }
                                >
                                  <path d="M58 55H110M162 55H182Q190 55 190 28H224M182 55Q190 55 190 82H224" />
                                  <rect
                                    class="flow-input"
                                    x="8"
                                    y="38"
                                    width="50"
                                    height="34"
                                    rx="4"
                                  />
                                  <rect
                                    class="flow-agent"
                                    x="110"
                                    y="32"
                                    width="52"
                                    height="46"
                                    rx="4"
                                  />
                                  <rect
                                    class="flow-output"
                                    x="224"
                                    y="11"
                                    width="44"
                                    height="34"
                                    rx="4"
                                  />
                                  <rect
                                    class="flow-output"
                                    x="224"
                                    y="65"
                                    width="44"
                                    height="34"
                                    rx="4"
                                  />
                                </Show>
                              </svg>
                            </Show>
                          </div>
                          <strong>{displayLabel(title)}</strong>
                          <p>
                            {title === 'Blank canvas'
                              ? tr('ma54b0f83d058')
                              : [
                                    'Answer new issues',
                                    'Price watch',
                                    'Post with a picture',
                                  ].includes(title)
                                ? tr('m40314e571e89')
                                : tr('m6880908d896b')}
                          </p>
                        </button>
                      )}
                    </For>
                  </div>
                  <button class="subtle" onClick={() => void create('My first workflow')}>
                    {tr('mc6f1f74e0528')}
                  </button>
                  <button class="text-button" onClick={() => file.click()}>
                    {tr('mb16dc796bc1a')}
                  </button>
                </div>
              }
            >
              <div class="canvas-title">
                <span>{tr('m5079c1637426')}</span>
                <Badge>
                  {graph().nodes.length}
                  {tr('m947f2e4e4489')}
                </Badge>
              </div>
              <Show when={!graph().nodes.length}>
                <div class="canvas-empty">
                  <Icon name="workflow" size="var(--size-33px)" />
                  <h2>{tr('me625ece6741c')}</h2>
                  <p>{tr('m731748671c83')}</p>
                  <div>
                    <button class="primary" onClick={() => setAdd(true)}>
                      <Icon name="plus" size="var(--size-14px)" />
                      {tr('mc39cfd63dab6')}
                    </button>
                    <button class="subtle" onClick={template}>
                      {tr('mdfb19de5bd8e')}
                      <Icon name="sparkles" size="var(--size-14px)" />
                    </button>
                  </div>
                </div>
              </Show>
              <div
                class="workflow-stage"
                style={{
                  transform: `translate(${pan().x}px,${pan().y}px) scale(${zoom()})`,
                  '--workflow-hit-size': `${24 / zoom()}px`,
                }}
              >
                <svg class="workflow-edges" width="10000" height="10000">
                  <defs>
                    <marker
                      id="arrowhead"
                      viewBox="0 0 10 10"
                      refX="9"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-88729b)" />
                    </marker>
                  </defs>
                  <For each={graph().edges}>
                    {(edge) => {
                      const from = () => graph().nodes.find((n) => n.id === edge.from),
                        to = () => graph().nodes.find((n) => n.id === edge.to);
                      const path = () => {
                        if (!from() || !to()) return '';
                        const sx = from()!.x + 244,
                          sy =
                            from()!.y +
                            (edge.branch === 'yes' ? 160 : edge.branch === 'no' ? 190 : 52),
                          tx = to()!.x,
                          ty = to()!.y + 52;
                        return `M ${sx} ${sy} C ${sx + 100} ${sy}, ${tx - 100} ${ty}, ${tx} ${ty}`;
                      };
                      return (
                        <path
                          class="workflow-edge"
                          d={path()}
                          marker-end="url(#arrowhead)"
                          role="button"
                          tabindex="0"
                          aria-label={tr('me9e9e26c6c2f')}
                          onClick={() =>
                            mutate((g) => (g.edges = g.edges.filter((e) => e.id !== edge.id)))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Delete' || e.key === 'Enter')
                              mutate((g) => (g.edges = g.edges.filter((v) => v.id !== edge.id)));
                          }}
                        />
                      );
                    }}
                  </For>
                </svg>
                <For each={graph().nodes}>
                  {(node) => {
                    const kind = kinds.find((k) => k.kind === node.kind)!;
                    const status = () => nodeStatus(node.id);
                    return (
                      <article
                        class={`workflow-node ${node.kind} ${selected() === node.id ? 'selected' : ''} ${status()?.status || ''}`}
                        data-node-id={node.id}
                        data-node-color={node.color || 'inherit'}
                        style={{
                          left: node.x + 'px',
                          top: node.y + 'px',
                          '--node-color':
                            node.color && node.color !== 'inherit'
                              ? `var(--agent-chat-${node.color})`
                              : kind.color,
                        }}
                        onClick={() => setSelected(node.id)}
                        onPointerDown={(e) => drag(e, node)}
                      >
                        <Show when={selected() === node.id && !nodeQuery().trim()}>
                          <div class="node-toolbar">
                            <IconButton
                              icon="copy"
                              label={tr('mfcd727838802', { v0: node.name })}
                              onClick={() =>
                                mutate((g) =>
                                  g.nodes.push({
                                    ...node,
                                    id: 'node-' + crypto.randomUUID(),
                                    x: node.x + 32,
                                    y: node.y + 32,
                                  }),
                                )
                              }
                            />
                            <IconButton
                              icon="copy"
                              label={tr('r16WorkflowCopyNode', { v0: node.name })}
                              onClick={() => void copyText(JSON.stringify(node, null, 2))}
                            />
                            <IconButton
                              icon="lock"
                              label={node.locked ? tr('mc8c98b2dbae0') : tr('m9f38e2843c00')}
                              active={node.locked}
                              onClick={() => updateNode(node.id, { locked: !node.locked })}
                            />
                            <IconButton
                              icon="trash"
                              label={tr('m3468c78743f0', { v0: node.name })}
                              disabled={node.locked}
                              onClick={() =>
                                mutate((g) => {
                                  g.nodes = g.nodes.filter((n) => n.id !== node.id);
                                  g.edges = g.edges.filter(
                                    (e) => e.from !== node.id && e.to !== node.id,
                                  );
                                })
                              }
                            />
                          </div>
                        </Show>
                        <header>
                          <span>
                            <Icon name={kind.icon} size="var(--size-15px)" />
                          </span>
                          <input
                            aria-label={tr('m0ab40b88399b')}
                            disabled={node.locked}
                            value={node.name}
                            maxlength={80}
                            onInput={(e) => updateNode(node.id, { name: e.currentTarget.value })}
                          />
                          <Show when={node.locked}>
                            <Icon name="lock" size="var(--size-11px)" />
                          </Show>
                          <Show when={status()?.status === 'done'}>
                            <Icon name="check" size="var(--size-13px)" />
                          </Show>
                        </header>
                        <div class="node-kind">
                          {label(kind.name).toLocaleUpperCase()}
                          <Badge>
                            {node.kind === 'model'
                              ? tr('ma77bd5462a4f')
                              : node.kind === 'trigger'
                                ? tr('mb0b9fe24ffa9')
                                : tr('m71988c4d8e08')}
                          </Badge>
                        </div>
                        <div class="node-fields">
                          <Show when={node.kind === 'output'}>
                            <select
                              aria-label={tr('r16WorkflowOutputKind')}
                              disabled={node.locked}
                              value={node.outputMode || 'result'}
                              onChange={(event) =>
                                updateNode(node.id, {
                                  outputMode: event.currentTarget.value as
                                    'result' | 'notification',
                                })
                              }
                            >
                              <option value="result">{tr('r16WorkflowResult')}</option>
                              <option value="notification">{tr('r16WorkflowNotification')}</option>
                            </select>
                            <input
                              aria-label={tr('r16WorkflowOutputTitle')}
                              disabled={node.locked}
                              maxlength={120}
                              value={node.outputTitle || ''}
                              onInput={(event) =>
                                updateNode(node.id, {
                                  outputTitle: event.currentTarget.value,
                                  outputMode: node.outputMode || 'result',
                                })
                              }
                            />
                            <small>{tr('r16WorkflowOutputHint')}</small>
                          </Show>
                          <textarea
                            aria-label={tr('me429f8620e27', { v0: label(kind.name) })}
                            disabled={node.locked}
                            placeholder={
                              node.kind === 'condition'
                                ? tr('m1c1d15324def')
                                : node.kind === 'approval'
                                  ? tr('m9b50ba46bc39')
                                  : node.kind === 'note'
                                    ? tr('m7cfe1763cecc')
                                    : tr('m7659eb15fd59')
                            }
                            value={node.text}
                            rows={3}
                            onInput={(e) =>
                              updateNode(node.id, {
                                text: e.currentTarget.value,
                                ...(node.kind === 'output'
                                  ? { outputMode: node.outputMode || 'result' }
                                  : {}),
                              })
                            }
                          />
                          <Show when={['agent', 'model'].includes(node.kind)}>
                            <select
                              aria-label={tr('m8c02a4be8977')}
                              disabled={node.locked}
                              value={node.agentId || ''}
                              onChange={(e) =>
                                updateNode(node.id, { agentId: e.currentTarget.value || undefined })
                              }
                            >
                              <option value="" selected={!node.agentId}>
                                {tr('m7c42b83a993e')}
                              </option>
                              <For each={snapshot()?.agents}>
                                {(a) => (
                                  <option value={a.id} selected={a.id === node.agentId}>
                                    {a.name}
                                    {node.kind === 'model' ? ' · ' + a.model : ''}
                                  </option>
                                )}
                              </For>
                            </select>
                            <Show
                              when={snapshot()?.agents.find((agent) => agent.id === node.agentId)}
                            >
                              {(agent) => (
                                <small class="workflow-model-chip">{agent().model}</small>
                              )}
                            </Show>
                          </Show>
                          <Show when={['loop', 'group'].includes(node.kind)}>
                            <label>
                              {tr('mb700d4bdf751')}
                              <textarea
                                aria-label={tr('m2ab409843947', { v0: node.name })}
                                value={JSON.stringify(node.body, null, 2)}
                                onChange={(e) => {
                                  try {
                                    updateNode(node.id, {
                                      body: JSON.parse(e.currentTarget.value),
                                    });
                                  } catch {
                                    notify(tr('mbce752290cea'));
                                  }
                                }}
                              />
                            </label>
                            <Show when={node.kind === 'loop'}>
                              <label>
                                {tr('m4740b5737153')}
                                <input
                                  type="number"
                                  min="1"
                                  max="10"
                                  value={node.iterations || 1}
                                  onChange={(e) =>
                                    updateNode(node.id, {
                                      iterations: Number(e.currentTarget.value),
                                    })
                                  }
                                />
                              </label>
                            </Show>
                          </Show>
                          <Show when={node.kind === 'condition'}>
                            <input
                              aria-label={tr('mc1ab4306c347')}
                              value={node.check || ''}
                              disabled={node.locked}
                              placeholder={tr('mb55889925aa4')}
                              onInput={(e) => updateNode(node.id, { check: e.currentTarget.value })}
                            />
                            <div class="condition-branches">
                              <span>
                                {tr('m85a39ab345d6')}
                                <Icon name="check" size="var(--size-11px)" />
                              </span>
                              <span>
                                {tr('m1ea442a134b2')}
                                <Icon name="close" size="var(--size-11px)" />
                              </span>
                            </div>
                          </Show>
                        </div>
                        <Show when={!['trigger', 'prompt', 'note'].includes(node.kind)}>
                          <button
                            class="node-port input"
                            aria-label={tr('ma764cf62843b', { v0: node.name })}
                            title={tr('m56c35d96c22c')}
                            onClick={(e) => {
                              e.stopPropagation();
                              connect(node.id);
                            }}
                          />
                        </Show>
                        <Show when={!['output', 'note', 'condition'].includes(node.kind)}>
                          <button
                            class={`node-port output ${source()?.id === node.id ? 'armed' : ''}`}
                            aria-label={tr('m823053d872b8', { v0: node.name })}
                            title={tr('m2c7f5a743107')}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSource({ id: node.id });
                            }}
                          />
                        </Show>
                        <Show when={node.kind === 'condition'}>
                          <For each={['yes', 'no'] as const}>
                            {(branch) => (
                              <button
                                class={`node-port output ${branch}`}
                                aria-label={tr('m03afc0dc0856', { v0: node.name, v1: branch })}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSource({ id: node.id, branch });
                                }}
                              />
                            )}
                          </For>
                        </Show>
                        <Show
                          when={['trigger', 'prompt', 'agent', 'model', 'output'].includes(
                            node.kind,
                          )}
                        >
                          <button
                            class="node-run-button"
                            disabled={
                              requesting() ||
                              isRunning() ||
                              (node.kind !== 'trigger' && !hasPrecedingResults(node.id))
                            }
                            title={
                              node.kind !== 'trigger' && !hasPrecedingResults(node.id)
                                ? tr('r16WorkflowInputsHint')
                                : undefined
                            }
                            onClick={() =>
                              void runWorkflow(node.kind === 'trigger' ? undefined : node.id)
                            }
                          >
                            {node.kind === 'trigger'
                              ? tr('r16WorkflowRunNow')
                              : tr('r16WorkflowRunStep')}
                          </button>
                          <Show when={node.kind === 'trigger'}>
                            <button onClick={() => setTriggersOpen(true)}>
                              {tr('r16WorkflowTriggerSettings')}
                            </button>
                          </Show>
                        </Show>
                        <Show when={nodePhase(node.id)}>
                          <footer class="node-result" aria-live="polite">
                            <span>{displayLabel(nodePhase(node.id))}</span>
                            <Show when={isRunning() && nodeRun(node.id)?.id === run()?.id}>
                              <small>
                                {Math.max(
                                  0,
                                  Math.floor((clock() - nodeRun(node.id)!.createdAt) / 1000),
                                )}{' '}
                                {tr('r16WorkflowSeconds')}
                              </small>
                              <button
                                onClick={() =>
                                  void act('workflow.stop', { id: nodeRun(node.id)!.id })
                                }
                              >
                                {tr('mb7ec68a21ea3')}
                              </button>
                            </Show>
                          </footer>
                        </Show>
                        <Show when={status()?.output}>
                          <footer class="node-result">
                            <Show when={status()!.output}>
                              <details>
                                <summary>{tr('m6e7d50e84f47')}</summary>
                                <Show when={node.outputTitle}>
                                  <strong>{node.outputTitle}</strong>
                                </Show>
                                <p>{status()!.output}</p>
                                <button onClick={() => void copyText(status()!.output)}>
                                  {tr('r16WorkflowCopyResult')}
                                </button>
                              </details>
                            </Show>
                          </footer>
                        </Show>
                      </article>
                    );
                  }}
                </For>
              </div>
            </Show>
          </div>
          <div class="workflow-controlbar">
            <Show when={workflow()}>
              <div class="canvas-tools">
                <IconButton
                  icon="pointer"
                  label={tr('m885911b98fa7')}
                  active={tool() === 'select'}
                  onClick={() => setTool('select')}
                />
                <IconButton
                  icon="hand"
                  label={tr('m50e782ce419e')}
                  active={tool() === 'pan'}
                  onClick={() => setTool('pan')}
                />
                <button onClick={() => addNode('note')}>{tr('r16WorkflowAddNote')}</button>
                <button disabled title={tr('m4f7d64017689')}>
                  {tr('r16WorkflowPenSoon')}
                </button>
                <button disabled title={tr('m4f7d64017689')}>
                  {tr('r16WorkflowShapeSoon')}
                </button>
                <select
                  aria-label={tr('r16WorkflowNodeColor')}
                  disabled={
                    !selected() || !!graph().nodes.find((node) => node.id === selected())?.locked
                  }
                  value={graph().nodes.find((node) => node.id === selected())?.color || 'inherit'}
                  onChange={(event) =>
                    updateNode(selected(), {
                      color: event.currentTarget.value as WorkflowNode['color'],
                    })
                  }
                >
                  <For each={['inherit', 'mint', 'amber', 'rose', 'sky', 'violet'] as const}>
                    {(color) => (
                      <option
                        value={color}
                        selected={
                          color ===
                          (graph().nodes.find((node) => node.id === selected())?.color || 'inherit')
                        }
                      >
                        {tr('r16Color' + color)}
                      </option>
                    )}
                  </For>
                </select>
                <span />
                <IconButton
                  icon="undo"
                  label={tr('ma8283ade3185')}
                  disabled={!undo().length}
                  onClick={undoGraph}
                />
                <IconButton
                  icon="redo"
                  label={tr('m74273989b096')}
                  disabled={!redo().length}
                  onClick={redoGraph}
                />
                <span />
                <button class="add-node-button" onClick={() => setAdd(!add())}>
                  <Icon name="plus" size="var(--size-15px)" />
                  {tr('m1ba44456db5e')}
                </button>
              </div>
              <Show when={add()}>
                <div class="node-add-menu dropdown">
                  <span class="menu-label">{tr('m57b9811f97f2')}</span>
                  <For each={kinds}>
                    {(k) => (
                      <button onClick={() => addNode(k.kind)}>
                        <span style={{ color: k.color }}>
                          <Icon name={k.icon} size="var(--size-17px)" />
                        </span>
                        <span>
                          <strong>{label(k.name)}</strong>
                          <small>{label(k.hint)}</small>
                        </span>
                        <Icon name="plus" size="var(--size-12px)" />
                      </button>
                    )}
                  </For>
                </div>
              </Show>
              <div class="canvas-zoom">
                <IconButton
                  icon="zoomout"
                  label={tr('mbc7b631a689b')}
                  onClick={() => setZoom((v) => Math.max(0.25, v - 0.1))}
                />
                <button title={tr('m91a661b24f1b')} onClick={() => setZoom(1)}>
                  {Math.round(zoom() * 100)}%
                </button>
                <IconButton
                  icon="zoomin"
                  label={tr('m0e47f09a748f')}
                  onClick={() => setZoom((v) => Math.min(2, v + 0.1))}
                />
                <span />
                <IconButton
                  icon="maximize"
                  label={tr('m807bdc94121e')}
                  onClick={() => {
                    if (!graph().nodes.length) return;
                    const maxX = Math.max(...graph().nodes.map((n) => n.x + 260)),
                      maxY = Math.max(...graph().nodes.map((n) => n.y + 260));
                    setZoom(
                      Math.min(
                        1,
                        (viewport.clientWidth - 90) / maxX,
                        (viewport.clientHeight - 120) / maxY,
                      ),
                    );
                    setPan({ x: 35, y: 35 });
                  }}
                />
              </div>
              <Show when={source()}>
                <div class="connection-hint">
                  <span>{tr('m1d64da6ef7e3')}</span>
                  <button onClick={() => setSource(undefined)}>{tr('m19766ed6ccb2')}</button>
                </div>
              </Show>
            </Show>
          </div>
        </div>
        <Show when={showRuns()}>
          <aside class="workflow-runs">
            <header>
              <h2>{tr('maddf321bfa5b')}</h2>
              <IconButton
                icon="close"
                label={tr('mc2b029a211ee')}
                onClick={() => setShowRuns(false)}
              />
            </header>
            <Show when={!runs().length}>
              <p class="runs-empty">{tr('m6b69f6e6e2ed')}</p>
            </Show>
            <For each={runs()}>{(r) => <RunCard run={r} />}</For>
          </aside>
        </Show>
      </div>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label={tr('mb16dc796bc1a')}
        onChange={async (e) => {
          const f = e.currentTarget.files?.[0];
          if (!f) return;
          try {
            if (f.size > 1000000) throw new Error('Workflow file is too large');
            const data = JSON.parse(await f.text());
            await create(data.name || 'Imported workflow', data.graph || data);
          } catch (err: any) {
            notify(err.message || tr('m478e6deb6748'));
          }
          file.value = '';
        }}
      />
      <Show when={newDialog()}>
        <NewWorkflow onClose={() => setNewDialog(false)} onCreate={(title) => void create(title)} />
      </Show>
      <Show when={versions()}>
        <Modal
          title={tr('mce5b9ae0e387')}
          description={tr('m01f24a6abf43')}
          onClose={() => setVersions(undefined)}
        >
          <div class="version-list">
            <For each={versions()}>
              {(v) => (
                <div>
                  <span>
                    <strong>
                      {v.kind === 'auto'
                        ? tr('m0711df244ec7')
                        : v.kind === 'run'
                          ? tr('mfa56b043d632')
                          : tr('me4f0afd958b4')}
                    </strong>
                    <small>
                      {tr('me330d85ff901')}
                      {v.revision} · {new Date(v.createdAt).toLocaleString()}
                    </small>
                  </span>
                  <button
                    class="subtle small"
                    onClick={async () => {
                      try {
                        await flush();
                        const w = await act<Workflow>('workflow.restore', {
                          id: workflow()!.id,
                          versionId: v.id,
                          revision: revision(),
                        });
                        if (w) {
                          setGraph(clone(w.graph));
                          setRevision(w.revision);
                          setVersions(undefined);
                        }
                      } catch {}
                    }}
                  >
                    {tr('ma76e13b98392')}
                  </button>
                </div>
              )}
            </For>
            <Show when={!versions()?.length}>
              <p class="runs-empty">{tr('m00f8788e7ab2')}</p>
            </Show>
          </div>
        </Modal>
      </Show>
    </div>
  );
}
function RunCard(props: { run: WorkflowRun }) {
  return (
    <div class="run-card">
      <header>
        <Badge
          tone={
            props.run.status === 'done' ? 'green' : props.run.status === 'approval' ? 'orange' : ''
          }
        >
          {displayLabel(props.run.status)}
        </Badge>
        <time>
          {new Date(props.run.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </time>
      </header>
      <For each={props.run.steps}>
        {(step) => (
          <div class="run-step">
            <Icon
              name={
                step.status === 'done'
                  ? 'check'
                  : step.status === 'approval'
                    ? 'shield'
                    : step.status === 'failed'
                      ? 'close'
                      : 'clock'
              }
              size="var(--size-13px)"
            />
            <span>
              {props.run.graph.nodes.find((n) => n.id === step.nodeId)?.name}
              <small>{displayLabel(step.status)}</small>
              <details>
                <summary>{tr('m2cdb89fc5b95')}</summary>
                <p>{step.input || tr('m008d5a8b25a6')}</p>
                <p>{step.output || tr('mfaf2f6667eb8')}</p>
              </details>
            </span>
            <Show when={step.status === 'approval' && props.run.status === 'approval'}>
              <div class="approval-buttons">
                <button
                  onClick={() =>
                    void act('workflow.decide', {
                      id: props.run.id,
                      nodeId: step.nodeId,
                      approved: true,
                    })
                  }
                  aria-label={tr('m112a9b4d9787')}
                >
                  <Icon name="check" size="var(--size-13px)" />
                </button>
                <button
                  onClick={() =>
                    void act('workflow.decide', {
                      id: props.run.id,
                      nodeId: step.nodeId,
                      approved: false,
                    })
                  }
                  aria-label={tr('m9dba1d4e5a59')}
                >
                  <Icon name="close" size="var(--size-13px)" />
                </button>
              </div>
            </Show>
          </div>
        )}
      </For>
      <Show when={props.run.error}>
        <p class="run-error">{props.run.error}</p>
      </Show>
      <Show when={props.run.steps.at(-1)?.output && props.run.status === 'done'}>
        <details>
          <summary>{tr('maead3fa0b5dc')}</summary>
          <p>{props.run.steps.at(-1)?.output}</p>
        </details>
      </Show>
    </div>
  );
}
function NewWorkflow(props: { onClose: () => void; onCreate: (name: string) => void }) {
  const [name, setName] = createSignal('');
  return (
    <Modal title={tr('m91f5e78555f4')} description={tr('mb89ba470bb80')} onClose={props.onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          props.onCreate(name());
        }}
      >
        <Field label={tr('m43d40c5c912a')}>
          <input
            required
            maxlength={80}
            placeholder={tr('m8a6a108218c2')}
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </Field>
        <footer class="modal-footer">
          <button class="subtle" type="button" onClick={props.onClose}>
            {tr('m19766ed6ccb2')}
          </button>
          <button class="primary">{tr('m3a5350ee003d')}</button>
        </footer>
      </form>
    </Modal>
  );
}
