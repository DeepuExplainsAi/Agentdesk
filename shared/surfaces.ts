import { z } from 'zod';
import type { Snapshot } from './types';
import { workingSignal } from './response-style';
export const surfacePreferences = z.object({
  show: z.boolean().default(true),
  position: z.enum(['app', 'overlay']).default('app'),
  display: z.enum(['app', 'primary']).default('app'),
  edge: z.enum(['left', 'right']).default('right'),
  size: z.number().int().min(24).max(64).default(30),
  autoHide: z.boolean().default(false),
  edgeStrip: z.boolean().default(true),
  finished: z.boolean().default(true),
  unread: z.boolean().default(true),
  excluded: z.array(z.string().max(120)).max(1000).default([]),
  multi: z.boolean().default(true),
  opacity: z.number().min(0.2).max(1).default(1),
});
export type SurfacePreferences = z.infer<typeof surfacePreferences>;
export const readSurface = (value: unknown) => {
  const result = surfacePreferences.safeParse(value);
  return result.success ? result.data : surfacePreferences.parse({});
};
export type SurfaceEvent = {
  agentId: string;
  kind: 'question' | 'finished' | 'message' | 'working';
};
/** Shared projection for every companion surface. Completions are transitions, not historical guesses. */
export class SurfaceFeed {
  private previous = new Map<string, string>();
  private finished = new Map<string, number>();
  update(snapshot: Snapshot, now: number): SurfaceEvent[] {
    const events: SurfaceEvent[] = [];
    const next = new Map<string, string>();
    for (const delivery of snapshot.deliveries) {
      if (
        delivery.status === 'complete' &&
        ['running', 'queued', 'held'].includes(this.previous.get(delivery.id) || '')
      )
        this.finished.set(delivery.agentId, now + 30000);
      next.set(delivery.id, delivery.status);
    }
    this.previous = next;
    for (const agent of snapshot.agents) {
      if (agent.hidden) continue;
      if (snapshot.questions?.some((q) => q.agentId === agent.id && q.status === 'pending'))
        events.push({ agentId: agent.id, kind: 'question' });
      if (agent.unread) events.push({ agentId: agent.id, kind: 'message' });
      if (workingSignal(snapshot.settings.responseStyle, agent.status))
        events.push({ agentId: agent.id, kind: 'working' });
      if ((this.finished.get(agent.id) || 0) > now)
        events.push({ agentId: agent.id, kind: 'finished' });
      else this.finished.delete(agent.id);
    }
    for (const id of this.finished.keys())
      if (!snapshot.agents.some((a) => a.id === id)) this.finished.delete(id);
    return events;
  }
}
