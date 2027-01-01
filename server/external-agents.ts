// Spec file 03 row 161 (AUD-03-078-A): external agent definitions. Plaintext identifier, command and declared
// environment variable names; the values are one sealed dictionary per definition. Counts against HOST_AGENT_CAP.
import type { Store } from './db';
import type { Secrets } from './secrets';
import { assertHostAgentCapacity } from './agent-caps';

const ENV_NAME = /^[A-Z_][A-Z0-9_]{0,63}$/;
const ENV_NAME_LIMIT = 32;

export type ExternalAgent = { id: string; command: string; envNames: string[] };

export function validateExternalAgent(input: ExternalAgent): ExternalAgent {
  if (!input.id || input.id.length > 64) throw new Error('External agent identifier is required (up to 64 characters)');
  const command = input.command.trim();
  if (!command || command.length > 512) throw new Error('External agent command is required (up to 512 characters)');
  if (input.envNames.length > ENV_NAME_LIMIT) throw new Error(`Declared environment variables are limited to ${ENV_NAME_LIMIT}`);
  const seen = new Set<string>();
  for (const name of input.envNames) {
    if (!ENV_NAME.test(name)) throw new Error('Declared environment variable name is not valid');
    if (seen.has(name)) throw new Error('Declared environment variable names must be unique (duplicate)');
    seen.add(name);
  }
  return { ...input, command };
}

function secretId(id: string) {
  return 'external-agent-env-' + id;
}

/** Saves the definition and the sealed values. The save counts against the host agent cap. */
export function saveExternalAgent(
  store: Store,
  secrets: Secrets,
  input: ExternalAgent,
  values: Record<string, string>,
  capacity: { currentAgents: number },
): ExternalAgent {
  const agent = validateExternalAgent(input);
  const existing = store.get<ExternalAgent>('externalAgents', agent.id);
  // Re-saving an existing definition does not add an agent; a new one does.
  if (!existing) assertHostAgentCapacity(capacity.currentAgents + store.all('externalAgents').length);
  for (const name of Object.keys(values))
    if (!agent.envNames.includes(name)) throw new Error(`Environment variable ${name} is not declared`);
  secrets.set(secretId(agent.id), JSON.stringify(values));
  store.put('externalAgents', agent);
  return agent;
}

export function loadExternalAgent(store: Store, id: string): ExternalAgent | undefined {
  return store.get<ExternalAgent>('externalAgents', id);
}

/** The sealed environment values for a definition. */
export function externalAgentEnv(store: Store, secrets: Secrets, id: string): Record<string, string> {
  if (!store.get('externalAgents', id)) return {};
  return JSON.parse(secrets.get(secretId(id)) || '{}');
}
