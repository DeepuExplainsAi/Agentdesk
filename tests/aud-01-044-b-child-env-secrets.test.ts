import { it, expect, beforeEach } from 'vitest';
import { childEnvironment, childEnvironmentWithSecrets } from '../server/child-environment';
import { redactSecrets, clearSecretValues } from '../server/secret-redaction';

// Spec file 00 row 134 (AUD-01-044): the child environment is the allowlisted base merged with the per-agent secrets,
// and each secret value is registered for redaction. Names must look like environment variable names.
beforeEach(() => clearSecretValues());

it('keeps the allowlisted base and drops other inherited credentials', () => {
  const source = { PATH: '/bin', OPENAI_API_KEY: 'should-not-pass', HOME: '/home/u' } as NodeJS.ProcessEnv;
  const env = childEnvironmentWithSecrets({}, source);
  expect(env).toEqual(childEnvironment(source));
  expect(env.OPENAI_API_KEY).toBeUndefined();
});

it('merges the per-agent secrets after the allowlist', () => {
  const source = { PATH: '/bin' } as NodeJS.ProcessEnv;
  const env = childEnvironmentWithSecrets({ AGENT_SERVICE_TOKEN: 'svc-0123456789' }, source);
  expect(env.PATH).toBe('/bin');
  expect(env.AGENT_SERVICE_TOKEN).toBe('svc-0123456789');
});

it('registers each secret value with the redaction engine', () => {
  childEnvironmentWithSecrets({ AGENT_SERVICE_TOKEN: 'svc-0123456789' }, {} as NodeJS.ProcessEnv);
  expect(redactSecrets('token svc-0123456789')).toBe('token [redacted]');
});

it('refuses a secret name that is not an environment variable name', () => {
  const refuse = 'Secret name is not an environment variable name';
  expect(() => childEnvironmentWithSecrets({ 'bad name=': 'x' }, {} as NodeJS.ProcessEnv)).toThrow(refuse);
  expect(() => childEnvironmentWithSecrets({ lower: 'x' }, {} as NodeJS.ProcessEnv)).toThrow(refuse);
});
