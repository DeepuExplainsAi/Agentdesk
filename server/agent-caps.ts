import { PublicError } from './public-error';

// Spec file 04, section 14: host-level agent cap. Enforced on agent.create regardless of the user preference.
export const HOST_AGENT_CAP = 500;

export function assertHostAgentCapacity(current: number): void {
  if (current >= HOST_AGENT_CAP)
    throw new PublicError(`Host agent limit of ${HOST_AGENT_CAP} reached; remove an agent before creating another`);
}
