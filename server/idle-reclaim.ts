// Spec file 00 row 303 (AUD-01-097): idle subprocess reclamation decisions. Pure; time is injected.
export const RECLAIM_SWEEP_MS = 60000;
export const PROBE_IDLE_MS = 60000;
export const PROVIDER_IDLE_MS = 600000;
export const SLOW_BOOT_IDLE_MS = 1800000;

export type ReclaimClient = {
  id: string;
  kind: 'probe' | 'provider' | 'slow-boot';
  assigned: boolean;
  busy: boolean;
  lastUsedAt: number;
};

export type ReclaimDecision = { id: string; reason: 'probe-idle' | 'provider-idle' | 'slow-boot-idle' };

/** Clients to close at time now. Busy clients are never reclaimed; a limit is reached at its exact value. */
export function reclaimDecisions(clients: ReclaimClient[], now: number): ReclaimDecision[] {
  const out: ReclaimDecision[] = [];
  for (const c of clients) {
    if (c.busy) continue;
    const idle = now - c.lastUsedAt;
    if (c.kind === 'probe' && !c.assigned && idle >= PROBE_IDLE_MS) out.push({ id: c.id, reason: 'probe-idle' });
    else if (c.kind === 'provider' && idle >= PROVIDER_IDLE_MS) out.push({ id: c.id, reason: 'provider-idle' });
    else if (c.kind === 'slow-boot' && idle >= SLOW_BOOT_IDLE_MS) out.push({ id: c.id, reason: 'slow-boot-idle' });
  }
  return out;
}
