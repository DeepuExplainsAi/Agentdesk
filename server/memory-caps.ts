// Spec file 04, section 14: up to 64 memories per agent. A new entry past the cap is refused, not evicted.
import { PublicError } from './public-error';

export const MEMORY_PER_AGENT_CAP = 64;

export function assertMemoryCapacity(store: { all<T>(name: string): T[] }, agentId: string): void {
  const count = store.all<{ agentId: string }>('memories').filter((m) => m.agentId === agentId).length;
  if (count >= MEMORY_PER_AGENT_CAP)
    throw new PublicError(`Memory limit of ${MEMORY_PER_AGENT_CAP} per agent reached; delete one before adding another`);
}
