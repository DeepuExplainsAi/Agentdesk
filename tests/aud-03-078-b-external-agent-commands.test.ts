import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { actors } from '../server/request-context';
import type { Identity } from '../server/auth';
import { registerExternalAgentCommands } from '../server/external-agent-commands';
import { readFileSync as readSource } from 'node:fs';

// Spec file 03 row 161 (AUD-03-078), slice B: an administrator saves an external agent definition. Declared variable names are
// plaintext; their values are one sealed dictionary; undeclared values are refused; the save counts against the host agent cap.
const owner = { id: 'user-owner', role: 'owner', agentIds: [] } as unknown as Identity;
const member = { id: 'user-member', role: 'member', agentIds: [] } as unknown as Identity;
let core: Core, dir: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-ext-agent-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  registerExternalAgentCommands(core, secrets);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const definition = (over: Record<string, unknown> = {}) => ({
  id: 'ext-1',
  command: 'my-agent --stdio',
  envNames: ['API_REGION', 'TOKEN_VALUE'],
  values: { TOKEN_VALUE: 'env-secret-VALUE-0004' },
  ...over,
});

it('an administrator saves the definition; the declared names are stored, the values sealed', async () => {
  await actors.run(owner, () => core.execute('externalAgent.save', definition()));
  const row = core.store.get<any>('externalAgents', 'ext-1');
  expect(row.envNames).toEqual(['API_REGION', 'TOKEN_VALUE']);
  expect(secrets.get('external-agent-env-ext-1')).toContain('env-secret-VALUE-0004');
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isFile()) expect(readFileSync(path).includes('env-secret-VALUE-0004')).toBe(false);
  }
});

it('refuses a value for an undeclared variable and a member caller', async () => {
  await expect(
    actors.run(owner, () => core.execute('externalAgent.save', definition({ values: { NOT_DECLARED: 'x' } }))),
  ).rejects.toThrow(/not declared/i);
  await expect(actors.run(member, () => core.execute('externalAgent.save', definition()))).rejects.toThrow(
    /administrator/i,
  );
  expect(core.store.get('externalAgents', 'ext-1')).toBeUndefined();
});

it('a new definition counts against the host agent cap', async () => {
  for (let i = 0; i < 500; i++) core.store.put('agents', { id: 'agent-' + i });
  await expect(actors.run(owner, () => core.execute('externalAgent.save', definition()))).rejects.toThrow(/limit/i);
});

it('the app entry registers the external agent commands', () => {
  const entry = readSource(new URL('../server/index.ts', import.meta.url), 'utf8');
  expect(entry).toContain('registerExternalAgentCommands(core, secrets);');
});
