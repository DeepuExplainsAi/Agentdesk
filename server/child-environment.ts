import { registerSecretValue } from './secret-redaction';

/** Never pass the server-only OpenRouter credential to the browser or offline child. */
export function childEnvironment(source: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const safe: NodeJS.ProcessEnv = {};
  // Explicit inherited runtime controls only. No tokens, cloud keys, cookies or proxy credentials.
  for (const key of [
    'PATH',
    'HOME',
    'TMPDIR',
    'TEMP',
    'TMP',
    'SystemRoot',
    'LANG',
    'LC_ALL',
    'TZ',
    'LD_LIBRARY_PATH',
    'AGENTDESK_DEMO_DELAY_MS',
    'AGENTDESK_TEST_HOOKS',
  ])
    if (source[key] !== undefined) safe[key] = source[key];
  return safe;
}

const SECRET_NAME = /^[A-Z_][A-Z0-9_]*$/;

/**
 * The allowlisted base merged with the per-agent secrets. Each secret value is registered for redaction.
 * Decision (task_plan.md): a secret named like an inherited key overrides it, because the spec merges after the allowlist.
 */
export function childEnvironmentWithSecrets(
  secrets: Record<string, string>,
  source: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  const env = childEnvironment(source);
  for (const [name, value] of Object.entries(secrets)) {
    if (!SECRET_NAME.test(name)) throw new Error('Secret name is not an environment variable name');
    registerSecretValue(value);
    env[name] = value;
  }
  return env;
}
