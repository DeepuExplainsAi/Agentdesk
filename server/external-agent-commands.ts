// Spec file 03 row 161 (AUD-03-078-B): saves an external agent definition for an administrator. The module checks the names,
// seals the values, and counts the save against the host agent cap.
import type { Core } from './core';
import type { Secrets } from './secrets';
import { saveExternalAgent } from './external-agents';
import { requireAdministrator } from './administrator';

export function registerExternalAgentCommands(core: Core, secrets: Secrets) {
  core.handlers.set('externalAgent.save', (input) => {
    requireAdministrator();
    return saveExternalAgent(
      core.store,
      secrets,
      { id: input.id, command: input.command, envNames: input.envNames },
      input.values,
      { currentAgents: core.store.all('agents').length },
    );
  });
}
