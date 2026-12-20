import { it, expect, afterEach } from 'vitest';
import { join } from 'node:path';
import { runJsonLines, runnerSecretEnvironment, stopPersistentProviders } from '../server/runner';
import { clearSecretValues } from '../server/secret-redaction';

// Spec file 00 row 134 (AUD-01-044): a per-runner secret reaches the child as an environment variable,
// and the child's stdout is redacted line by line before it is parsed, so no event carries the secret.
const persistentFixture = join(process.cwd(), 'tests/fixtures/env-provider.mjs');
const oneShotFixture = join(process.cwd(), 'tests/fixtures/env-echo-oneshot.mjs');
const def = (persistent: boolean) => ({
  id: persistent ? 'redact-persistent' : 'redact-oneshot',
  name: 'redact',
  command: process.execPath,
  args: [persistent ? persistentFixture : oneShotFixture],
  models: [],
  enabled: true,
  versionArgs: [],
  modelsArgs: [],
  persistent,
});
afterEach(async () => {
  await stopPersistentProviders();
  clearSecretValues();
});

async function deltasFor(persistent: boolean, secret: string) {
  const deltas: string[] = [];
  await runJsonLines(
    def(persistent),
    { prompt: 'hello' },
    (e) => {
      if (e?.type === 'delta') deltas.push(String(e.text));
    },
    new AbortController().signal,
    // The saved runner secret set, loaded the way the runner loads it (registers the value for redaction).
    runnerSecretEnvironment(JSON.stringify({ AGENTDESK_FIXTURE_VALUE: secret })),
    15000,
  );
  return deltas;
}

it('a one-shot child receives the secret, and its output event carries [redacted] instead', async () => {
  const deltas = await deltasFor(false, 'hunter2-secret-value');
  expect(deltas.join('')).toContain('[redacted]');
  expect(deltas.join('')).not.toContain('hunter2-secret-value');
});

it('a persistent child output is redacted the same way', async () => {
  const deltas = await deltasFor(true, 'hunter3-secret-value');
  expect(deltas.join('')).toContain('[redacted]');
  expect(deltas.join('')).not.toContain('hunter3-secret-value');
});

it('a secret that contains a quote is redacted in its JSON-escaped form too', async () => {
  const secret = 'quote"inside-secret';
  const deltas = await deltasFor(false, secret);
  expect(deltas.join('')).not.toContain('quote"inside-secret');
  expect(deltas.join('')).toContain('[redacted]');
});
