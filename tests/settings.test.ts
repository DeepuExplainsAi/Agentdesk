import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerKnowledge } from '../server/knowledge';
import { registerSettings } from '../server/settings';
import { Routines } from '../server/routines';
import { Runtime } from '../server/runtime';
import { Workflows } from '../server/workflows';
let c: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'agentdesk-settings-'));
  c = new Core(new Store(dir));
  registerKnowledge(c, new Secrets(c.store));
  registerSettings(c);
});
afterEach(() => {
  c.store.close();
  rmSync(dir, { recursive: true, force: true });
});
it('validates preferences and never enables telemetry', async () => {
  await c.execute('settings.update', {
    profileName: 'Deepu',
    sendShortcut: 'mod-enter',
    accent: '#709f96',
  });
  expect(c.snapshot().settings.profileName).toBe('Deepu');
  expect(c.snapshot().settings.analytics).toBe(false);
  await expect(c.execute('settings.update', { analytics: true })).rejects.toThrow();
  await expect(c.execute('settings.update', { accent: 'javascript:bad' })).rejects.toThrow();
});
it('installs original marketplace agents idempotently and skills locally', async () => {
  const a = await c.execute('marketplace.install', { templateId: 'template-research' });
  const again = await c.execute('marketplace.install', { templateId: 'template-research' });
  expect(again.id).toBe(a.id);
  expect(c.snapshot().agents).toHaveLength(1);
  await c.execute('marketplace.skill', { templateId: 'skill-clear-brief', agentId: a.id });
  expect(c.snapshot().skills[0].agentIds).toContain(a.id);
});
it('excludes vault secrets and provider credentials from exports', async () => {
  await c.execute('vault.save', { name: 'Private', kind: 'apiKey', secret: 'top-secret-value' });
  const exported = await c.execute('workspace.export');
  expect(exported.vault).toBeUndefined();
  expect(exported.providers).toBeUndefined();
  expect(JSON.stringify(exported)).not.toContain('top-secret-value');
});

it('seeds original demo content only explicitly and remains idempotent', async () => {
  const runtime = new Runtime(c);
  const routines = new Routines(c);
  const workflows = new Workflows(c, runtime);
  try {
    expect(c.snapshot().agents).toHaveLength(0);
    const demo = await c.execute('workspace.demo');
    expect(demo.agents).toHaveLength(4);
    expect(demo.channels).toHaveLength(1);
    expect(demo.memories).toHaveLength(1);
    expect(demo.skills).toHaveLength(1);
    expect(demo.routines).toHaveLength(1);
    expect(demo.routines[0].enabled).toBe(false);
    expect(demo.workflows).toHaveLength(1);
    const again = await c.execute('workspace.demo');
    expect(again.agents).toHaveLength(4);
    expect(again.workflows).toHaveLength(1);
  } finally {
    workflows.close();
    routines.close();
    runtime.close();
  }
});
