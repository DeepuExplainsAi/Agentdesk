import type { Graph } from '../shared/types';
import { createHash } from 'node:crypto';
import { PublicError } from './public-error';
/** Structured groups/loops only. Arbitrary cyclic graphs remain invalid. */
export function expandGraph(graph: Graph, depth = 0): Graph {
  if (depth > 3) throw new PublicError('Workflow nesting exceeds three levels');
  const out: Graph = { nodes: [], edges: [] };
  const boundaries = new Map<string, { inputs: string[]; outputs: string[] }>();
  const short = (s: string) =>
    'expanded-' + createHash('sha256').update(s).digest('hex').slice(0, 48);
  for (const node of graph.nodes) {
    if (!['loop', 'group'].includes(node.kind)) {
      out.nodes.push(node);
      boundaries.set(node.id, { inputs: [node.id], outputs: [node.id] });
      continue;
    }
    if (!node.body?.nodes.length) throw new PublicError('Groups and loops require a body graph');
    const count = node.kind === 'loop' ? node.iterations || 1 : 1;
    if (!Number.isInteger(count) || count < 1 || count > 10)
      throw new PublicError('Loop iterations must be 1 to 10');
    let first: string[] = [],
      previous: string[] = [];
    for (let iteration = 0; iteration < count; iteration++) {
      const child = expandGraph(node.body!, depth + 1);
      const remap = (id: string) => short(node.id + ':' + iteration + ':' + id);
      const inputs = child.nodes
        .filter((n) => n.kind !== 'note' && !child.edges.some((e) => e.to === n.id))
        .map((n) => remap(n.id));
      const outputs = child.nodes
        .filter((n) => n.kind !== 'note' && !child.edges.some((e) => e.from === n.id))
        .map((n) => remap(n.id));
      out.nodes.push(
        ...child.nodes.map((n) => ({
          ...n,
          id: remap(n.id),
          sourceKey: short(node.id + ':' + (n.sourceKey || n.id)),
          name: `${node.name} ${iteration + 1} · ${n.name}`,
        })),
      );
      out.edges.push(
        ...child.edges.map((e) => ({
          ...e,
          id: remap(e.id),
          from: remap(e.from),
          to: remap(e.to),
        })),
      );
      for (const from of previous)
        for (const to of inputs) out.edges.push({ id: short(from + to), from, to, type: 'text' });
      if (!iteration) first = inputs;
      previous = outputs;
      if (out.nodes.length > 300 || out.edges.length > 1000)
        throw new PublicError('Expanded workflow exceeds 300 steps or 1000 edges');
    }
    boundaries.set(node.id, { inputs: first, outputs: previous });
  }
  for (const edge of graph.edges) {
    const from = boundaries.get(edge.from),
      to = boundaries.get(edge.to);
    if (!from || !to) throw new PublicError('Missing workflow endpoint');
    for (const a of from.outputs)
      for (const b of to.inputs)
        out.edges.push({ ...edge, id: short(edge.id + a + b), from: a, to: b });
  }
  if (out.nodes.length > 300 || out.edges.length > 1000)
    throw new PublicError('Expanded workflow exceeds limits');
  return out;
}
