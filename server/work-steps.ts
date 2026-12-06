import type { Delivery, WorkStep } from '../shared/types';
type TurnStore = {
  hasDelivery?(id: string): boolean;
  getDelivery(id: string): Delivery;
  delivery(value: Delivery): unknown;
};
/** Record structure only, never arguments, token values, page text or tool output. */
export function inputShape(value: unknown, depth = 0): unknown {
  if (depth > 3) return 'nested';
  if (value === null) return 'null';
  if (Array.isArray(value))
    return {
      type: 'array',
      items: value.length ? inputShape(value[0], depth + 1) : 'empty',
      length: value.length,
    };
  if (typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value as object)
        .slice(0, 30)
        .map(([key, v]) => [
          /password|token|secret|credential|authorization/i.test(key)
            ? '[private]'
            : key.slice(0, 60),
          inputShape(v, depth + 1),
        ]),
    );
  return typeof value;
}
export function beginWorkStep(core: TurnStore, deliveryId: string, tool: string, input: unknown) {
  const delivery = core.getDelivery(deliveryId);
  const rows = delivery.workSteps || [];
  if (rows.length >= 200) return () => {};
  const sequence = Math.max(0, ...rows.map((r) => r.sequence)) + 1;
  const startedAt = Date.now();
  const row: WorkStep = {
    id: deliveryId + '-step-' + sequence,
    sequence,
    tool: tool.slice(0, 120),
    inputShape: inputShape(input),
    outcome: 'running',
    startedAt,
    durationMs: 0,
  };
  core.delivery({ ...delivery, workSteps: [...rows, row] });
  let ended = false;
  return (outcome: 'done' | 'error' | 'unknown' = 'done') => {
    if (ended) return;
    ended = true;
    if (core.hasDelivery && !core.hasDelivery(deliveryId)) return;
    const current = core.getDelivery(deliveryId);
    core.delivery({
      ...current,
      workSteps: (current.workSteps || []).map((r) =>
        r.id === row.id ? { ...r, outcome, durationMs: Math.max(0, Date.now() - startedAt) } : r,
      ),
    });
  };
}
