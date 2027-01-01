import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { HOST_AGENT_CAP } from '../server/agent-caps';
import { validateExternalAgent, saveExternalAgent, loadExternalAgent, externalAgentEnv } from '../server/external-agents';

// Spec file 03 row 161 (AUD-03-078), slice A: an external agent definition. Plaintext identifier, executable and the
// declared environment variable names; the key-value values are one sealed dictionary. Saving counts against the
// host agent cap (server/agent-caps.ts).
const base = { id: 'ext-one', command: '/usr/local/bin/ext-agent', envNames: ['EXT_TOKEN', 'EXT_REGION'] };

it('accepts a valid definition and refuses a blank command or a bad environment variable name', () => {
  expect(validateExternalAgent(base).command).toBe('/usr/local/bin/ext-agent');
  expect(() => validateExternalAgent({ ...base, command: '  ' })).toThrow(/command/);
  expect(() => validateExternalAgent({ ...base, envNames: ['lower-case'] })).toThrow(/environment variable/);
  expect(() => validateExternalAgent({ ...base, envNames: ['A', 'A'] })).toThrow(/duplicate/);
});

it('refuses a save at the host agent cap, counting external definitions too', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-078a-'));
  try {
    const store = new Store(dir);
    const secrets = new Secrets(store);
    expect(() =>
      saveExternalAgent(store, secrets, base, {}, { currentAgents: HOST_AGENT_CAP }),
    ).toThrow(/Host agent limit/);
    saveExternalAgent(store, secrets, base, {}, { currentAgents: HOST_AGENT_CAP - 1 });
    expect(() =>
      saveExternalAgent(
        store,
        secrets,
        { ...base, id: 'ext-two' },
        {},
        { currentAgents: HOST_AGENT_CAP - 1 },
      ),
    ).toThrow(/Host agent limit/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('stores names in plaintext, seals the values, and refuses values for undeclared names', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-078a-'));
  try {
    const store = new Store(dir);
    const secrets = new Secrets(store);
    saveExternalAgent(store, secrets, base, { EXT_TOKEN: 'tok-SECRET-78', EXT_REGION: 'eu' }, { currentAgents: 0 });
    const row = JSON.stringify(store.get('externalAgents', 'ext-one'));
    expect(row).toContain('EXT_TOKEN');
    expect(row).not.toContain('tok-SECRET-78');
    expect(loadExternalAgent(store, 'ext-one')?.envNames).toEqual(['EXT_TOKEN', 'EXT_REGION']);
    expect(externalAgentEnv(store, secrets, 'ext-one')).toEqual({ EXT_TOKEN: 'tok-SECRET-78', EXT_REGION: 'eu' });
    expect(() =>
      saveExternalAgent(store, secrets, base, { OTHER: 'x' }, { currentAgents: 0 }),
    ).toThrow(/not declared/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
