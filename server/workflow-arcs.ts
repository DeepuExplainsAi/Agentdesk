// Spec file 01 row 90 (AUD-01-090): arc classification and selective invalidation of a workflow graph. Pure.
import type { Graph, WorkflowEdge } from '../shared/types';

function outgoing(edges: WorkflowEdge[]) {
  const out = new Map<string, WorkflowEdge[]>();
  for (const e of edges) out.set(e.from, [...(out.get(e.from) ?? []), e]);
  return out;
}

/** Depth-first walk: an arc into a node still on the walk stack closes a cycle and is a backward (retry/loop) arc. */
export function classifyArcs(graph: Graph): { forward: string[]; backward: string[] } {
  const out = outgoing(graph.edges);
  const state = new Map<string, 'walking' | 'done'>();
  const backward = new Set<string>();
  const walk = (id: string) => {
    state.set(id, 'walking');
    for (const e of out.get(id) ?? []) {
      const s = state.get(e.to);
      if (s === 'walking') backward.add(e.id);
      else if (!s) walk(e.to);
    }
    state.set(id, 'done');
  };
  for (const node of graph.nodes) if (!state.has(node.id)) walk(node.id);
  return {
    forward: graph.edges.filter((e) => !backward.has(e.id)).map((e) => e.id),
    backward: [...backward],
  };
}

/** Changed nodes and the nodes reached from them along forward arcs. Backward arcs do not carry invalidation. */
export function invalidatedNodes(graph: Graph, changed: string[]): string[] {
  const { backward } = classifyArcs(graph);
  const forwardEdges = graph.edges.filter((e) => !backward.includes(e.id));
  const out = outgoing(forwardEdges);
  const seen = new Set(changed);
  const queue = [...changed];
  while (queue.length) {
    const id = queue.shift()!;
    for (const e of out.get(id) ?? []) {
      if (!seen.has(e.to)) {
        seen.add(e.to);
        queue.push(e.to);
      }
    }
  }
  return graph.nodes.map((n) => n.id).filter((id) => seen.has(id));
}
