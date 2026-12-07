import type { Delivery, Message, ReportedUsage } from './types';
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
    [
      'date',
      'agent',
      'provider',
      'model',
      'prompt_tokens',
      'completion_tokens',
      'cost_usd',
      'prompt_complete',
      'completion_complete',
      'cached_input_tokens',
      'cache_creation_tokens',
      'cache_read_complete',
      'cache_creation_complete',
    ],
    ...rows.map((d) => [
      new Date(d.createdAt).toISOString(),
      d.agentId,
      d.provider,
      d.model,
      d.usage?.promptTokens,
      d.usage?.completionTokens,
      d.usage?.cost,
      d.usage?.promptComplete,
      d.usage?.completionComplete,
      d.usage?.cacheReadComplete ? d.usage.cachedInputTokens : undefined,
      d.usage?.cacheCreationComplete ? d.usage.cacheCreationTokens : undefined,
      d.usage?.cacheReadComplete,
      d.usage?.cacheCreationComplete,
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

const finiteUsage = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
const addUsage = (base: number | undefined, next: number) => finiteUsage((base || 0) + next);
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** Compatible input token details are inclusive subsets of prompt_tokens.
 * base is fixed at the start of a provider request; repeated stream counters replace,
 * rather than add to, the previous event from that same request.
 */
export function accumulateUsage(
  raw: unknown,
  base: ReportedUsage | undefined,
  previous: ReportedUsage | undefined,
  firstRound: boolean,
): ReportedUsage | undefined {
  const wire = record(raw),
    details = record(wire.prompt_tokens_details);
  const prompt = finiteUsage(wire.prompt_tokens),
    output = finiteUsage(wire.completion_tokens),
    cost = finiteUsage(wire.cost);
  if (!['prompt_tokens', 'completion_tokens', 'cost'].some((key) => wire[key] !== undefined))
    return undefined;
  const next: ReportedUsage = { ...previous, currency: 'USD' };
  if (wire.prompt_tokens !== undefined && prompt === undefined) next.promptComplete = false;
  if (wire.completion_tokens !== undefined && output === undefined) next.completionComplete = false;
  if (prompt !== undefined) {
    next.promptTokens = addUsage(base?.promptTokens, prompt);
    next.promptComplete =
      firstRound || (base?.promptTokens !== undefined && base.promptComplete !== false);
  }
  if (output !== undefined) {
    next.completionTokens = addUsage(base?.completionTokens, output);
    next.completionComplete =
      firstRound || (base?.completionTokens !== undefined && base.completionComplete !== false);
  }
  if (cost !== undefined) next.cost = addUsage(base?.cost, cost);
  if (wire.prompt_tokens !== undefined) {
    const cached = finiteUsage(details.cached_tokens),
      created = finiteUsage(details.cache_creation_tokens);
    const consistent =
      prompt !== undefined &&
      !(cached !== undefined && created !== undefined && cached + created > prompt);
    const readKnown = consistent && cached !== undefined && cached <= prompt!;
    const creationKnown = consistent && created !== undefined && created <= prompt!;
    next.cacheReadComplete = readKnown && (firstRound || base?.cacheReadComplete === true);
    next.cacheCreationComplete =
      creationKnown && (firstRound || base?.cacheCreationComplete === true);
    if (readKnown) next.cachedInputTokens = addUsage(base?.cachedInputTokens, cached!);
    if (creationKnown) next.cacheCreationTokens = addUsage(base?.cacheCreationTokens, created!);
  }
  return next;
}

export function filterUsageMessages(rows: Message[], agentId = '', from = '', to = '') {
  return rows.filter(
    (row) =>
      (!agentId || row.agentId === agentId) &&
      (!from || row.createdAt >= Date.parse(from)) &&
      (!to || row.createdAt < Date.parse(to) + 86400000),
  );
}

/** Derived token metrics require complete parts for every selected delivery.
 * Known partial cost is explicitly accompanied by its row coverage.
 */
export function usageSummary(rows: Delivery[]) {
  const strict = (read: (usage: ReportedUsage) => number | undefined): number | undefined => {
    if (!rows.length) return undefined;
    const values = rows.map((row) => row.usage && finiteUsage(read(row.usage)));
    return values.every((value) => value !== undefined)
      ? finiteUsage(values.reduce<number>((n, value) => n + value!, 0))
      : undefined;
  };
  const known = rows.flatMap((row) =>
    finiteUsage(row.usage?.cost) === undefined ? [] : [row.usage!.cost!],
  );
  const prompt = strict((usage) =>
    usage.promptComplete === false ? undefined : usage.promptTokens,
  );
  const output = strict((usage) =>
    usage.completionComplete === false ? undefined : usage.completionTokens,
  );
  const validCache = (usage: ReportedUsage, value: number | undefined) => {
    const prompt = finiteUsage(usage.promptTokens);
    if (
      usage.promptComplete === false ||
      prompt === undefined ||
      value === undefined ||
      value > prompt
    )
      return undefined;
    if (
      usage.cacheReadComplete &&
      usage.cacheCreationComplete &&
      usage.cachedInputTokens !== undefined &&
      usage.cacheCreationTokens !== undefined &&
      usage.cachedInputTokens + usage.cacheCreationTokens > prompt
    )
      return undefined;
    return value;
  };
  const cached = strict((usage) =>
    usage.cacheReadComplete ? validCache(usage, usage.cachedInputTokens) : undefined,
  );
  const created = strict((usage) =>
    usage.cacheCreationComplete ? validCache(usage, usage.cacheCreationTokens) : undefined,
  );
  const processed =
    prompt !== undefined && output !== undefined ? finiteUsage(prompt + output) : undefined;
  return {
    cost: known.length ? finiteUsage(known.reduce((n, value) => n + value, 0)) : undefined,
    knownCostRows: known.length,
    totalRows: rows.length,
    processedTokens: processed,
    outputTokens: output,
    cachedInputTokens: cached,
    cacheCreationTokens: created,
    tokensWithoutCacheReads:
      processed !== undefined && cached !== undefined ? finiteUsage(processed - cached) : undefined,
    uncachedInputTokens:
      prompt !== undefined && cached !== undefined && created !== undefined
        ? finiteUsage(prompt - cached - created)
        : undefined,
    cacheHitRate:
      prompt !== undefined && prompt > 0 && cached !== undefined && cached <= prompt
        ? cached / prompt
        : undefined,
  };
}
