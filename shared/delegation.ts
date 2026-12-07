import type { Delivery } from './types';
/** A completed child that delegated is not final until its correlated synthesis ends. */
export function delegationResult(
  rows: Delivery[],
  delivery: Delivery,
  visited = new Set<string>(),
): Delivery | undefined {
  if (visited.has(delivery.id) || visited.size >= 16) return;
  visited.add(delivery.id);
  if (delivery.resumedBy) {
    const next = rows.find((row) => row.id === delivery.resumedBy);
    return next ? delegationResult(rows, next, visited) : undefined;
  }
  if (['stopped', 'error'].includes(delivery.status)) return delivery;
  if (delivery.status !== 'complete') return;
  if (
    !rows.some(
      (row) => row.parentDeliveryId === delivery.id && !row.summaryFor && !row.continuationOf,
    )
  )
    return delivery;
  const summary = rows
    .filter((row) => row.summaryFor === delivery.id)
    .sort((a, b) => (b.summaryRevision || 0) - (a.summaryRevision || 0))[0];
  return summary ? delegationResult(rows, summary, visited) : undefined;
}
