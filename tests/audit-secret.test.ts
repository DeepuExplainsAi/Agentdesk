import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { actors } from '../server/request-context';
import type { Identity } from '../server/auth';

// Every secret write and removal writes one record that names the secret, never its value.
const owner = { id: 'user-owner', role: 'owner', agentIds: [] } as unknown as Identity;
const VALUE = 'sk-live-XYZ123-do-not-log';
let core: Core, dir: string, secrets: Secrets;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'audit-secret-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const rowsFor = (action: string) =>
  core.store.db
    .prepare('SELECT actor, action, target, decision, surface FROM audit_log WHERE action=?')
    .all(action);

it('records a secret.set with the secret name and the actor, never the value', async () => {
  await actors.run(owner, () => secrets.set('provider-key', VALUE));
  expect(rowsFor('secret.set')).toEqual([
    {
      actor: 'user-owner',
      action: 'secret.set',
      target: 'provider-key',
      decision: 'allowed',
      surface: 'secrets',
    },
  ]);
  expect(secrets.get('provider-key')).toBe(VALUE);
});

it('records a secret.remove and keeps every audit row free of the value', async () => {
  secrets.set('provider-key', VALUE);
  await actors.run(owner, () => secrets.remove('provider-key'));
  expect(rowsFor('secret.remove')).toEqual([
    {
      actor: 'user-owner',
      action: 'secret.remove',
      target: 'provider-key',
      decision: 'allowed',
      surface: 'secrets',
    },
  ]);
  const everything = JSON.stringify(core.store.db.prepare('SELECT * FROM audit_log').all());
  expect(everything).not.toContain(VALUE);
});
