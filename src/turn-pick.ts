/** The turn the diagnostics panel shows: the newest turn that made tool calls, else the newest turn. */
export function pickTurn<T extends { createdAt?: number; workSteps?: unknown[] }>(
  deliveries: T[],
): { delivery: T; newest: boolean } | undefined {
  const sorted = [...deliveries].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  if (!sorted.length) return undefined;
  // A later routine run may have no steps; an empty list would hide the step that was asked about.
  const delivery = sorted.find((d) => (d.workSteps?.length ?? 0) > 0) ?? sorted[0];
  return { delivery, newest: delivery === sorted[0] };
}
