import { AsyncLocalStorage } from 'node:async_hooks';
import type { Identity } from './auth';
export const actors = new AsyncLocalStorage<Identity>();
export const currentActor = () => actors.getStore();

/** Shared server-side grant interpretation for indirect file/table/browser routes. */
export function agentAccessLevel(
  actor: Identity | undefined,
  agentId: string,
): 'none' | 'view' | 'chat' | 'manage' {
  if (!actor || actor.role === 'owner') return 'manage';
  const requested =
    actor.agentAccess?.[agentId] ??
    (actor.role === 'admin'
      ? 'manage'
      : actor.agentIds.includes(agentId)
        ? actor.role === 'read-only'
          ? 'view'
          : 'chat'
        : 'none');
  return actor.role === 'read-only' && requested !== 'none' ? 'view' : requested;
}
