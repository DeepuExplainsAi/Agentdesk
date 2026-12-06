import type { Delivery } from './types';
export function filterUsage(rows: Delivery[], agentId = '', from = '', to = '') {
  return rows.filter(
    (d) =>
      (!agentId || d.agentId === agentId) &&
      (!from || d.createdAt >= Date.parse(from)) &&
      (!to || d.createdAt < Date.parse(to) + 86400000),
  );
}
export function usageGroups(
  rows: Delivery[],
  agents: { id: string; name: string }[],
  providers: { id: string; name: string }[],
  dimension: string,
) {
  const groups = new Map<string, { id: string; name: string; count: number; rows: Delivery[] }>();
  for (const d of rows) {
    const id =
      dimension === 'Agent'
        ? d.agentId
        : dimension === 'Day'
          ? new Date(d.createdAt).toISOString().slice(0, 10)
          : dimension === 'Provider'
            ? d.provider || 'Unknown provider'
            : JSON.stringify([d.provider || 'Unknown provider', d.model || 'Unknown model']);
    const name =
      dimension === 'Agent'
        ? agents.find((a) => a.id === id)?.name || id
        : dimension === 'Provider'
          ? providers.find((p) => p.id === id)?.name || id
          : dimension === 'Day'
            ? id
            : `${d.provider || 'Unknown provider'} / ${d.model || 'Unknown model'}`;
    const g = groups.get(id) || { id, name, count: 0, rows: [] };
    g.rows.push(d);
    if (d.status === 'complete') g.count++;
    groups.set(id, g);
  }
  return [...groups.values()];
}
export function usageCsv(rows: Delivery[]) {
  const cell = (v: unknown) => {
    const s = String(v ?? '');
    return '"' + (/^[=+@\-\t\r]/.test(s) ? "'" + s : s).replaceAll('"', '""') + '"';
  };
  return [
    ['date', 'agent', 'provider', 'model', 'prompt_tokens', 'completion_tokens', 'cost_usd'],
    ...rows.map((d) => [
      new Date(d.createdAt).toISOString(),
      d.agentId,
      d.provider,
      d.model,
      d.usage?.promptTokens,
      d.usage?.completionTokens,
      d.usage?.cost,
    ]),
  ]
    .map((r) => r.map(cell).join(','))
    .join('\r\n');
}

/** Share of known reported cost only; missing cost and zero denominators remain unknown. */
export function usageShare(rows: Delivery[], all: Delivery[]): number | undefined {
  const known = rows.filter((d) => d.usage?.cost !== undefined);
  const total = all.reduce((n, d) => n + (d.usage?.cost || 0), 0);
  return known.length && total > 0
    ? known.reduce((n, d) => n + (d.usage?.cost || 0), 0) / total
    : undefined;
}
