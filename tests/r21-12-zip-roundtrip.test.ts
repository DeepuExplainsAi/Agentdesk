import { randomUUID } from 'node:crypto';
import { it, expect } from 'vitest';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { buildDiagnostics } from '../server/diagnostics';
import { recordAudit } from '../server/audit';

// Write the export, read it back, and compare each part with the data it was built from.
it('the diagnostics zip round-trips: parts, stored method, audit rows and secrets', async () => {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  const core = new Core(new Store(mkdtempSync(resolve('.agentdesk/r21-12-zip-'))));
  const lead = await core.execute('agent.create', { name: 'Lead' });
  const SECRET = 'sk-test-' + randomUUID().replace(/-/g, '');
  for (let i = 0; i < 25; i++)
    recordAudit(core.store.db, {
      actor: lead.id,
      surface: 'agent-tool',
      agent: lead.id,
      action: 'tool.permission',
      target: 'browser_open',
      decision: 'allowed',
      outcome: 'ran',
      args: { url: 'https://user:' + SECRET + '@example.test/x', n: i },
    });

  const bytes = buildDiagnostics(core, Date.now());
  // Level 0: entries are stored, so the first local header records method 0.
  expect(bytes[8]).toBe(0);
  expect(bytes[9]).toBe(0);

  const files = unzipSync(bytes);
  expect(Object.keys(files).sort()).toEqual([
    'agents.json',
    'audit.json',
    'runner.json',
    'version.json',
  ]);
  // Re-zip the read-back parts at level 0 and read again: every part keeps its content.
  const rezipped = unzipSync(zipSync(files, { level: 0 }));
  for (const name of Object.keys(files))
    expect(strFromU8(rezipped[name])).toBe(strFromU8(files[name]));
  // The agents part matches the store, not only its shape.
  const agents = JSON.parse(strFromU8(files['agents.json']));
  const stored = core.store.all<any>('agents').map((a) => a.id);
  expect(agents.map((a: any) => a.id).sort()).toEqual(stored.sort());

  const version = JSON.parse(strFromU8(files['version.json']));
  expect(typeof version.appVersion).toBe('string');
  expect(typeof version.platform).toBe('string');
  expect(typeof version.schemaVersion).toBe('number');

  const audit = JSON.parse(strFromU8(files['audit.json']));
  const total = (core.store.db.prepare('SELECT COUNT(*) AS n FROM audit_log').get() as any).n;
  expect(audit).toHaveLength(Math.min(20, total));
  const ids = new Set(
    (core.store.db.prepare('SELECT id FROM audit_log').all() as any[]).map((r) => r.id),
  );
  for (const row of audit) expect(ids.has(row.id)).toBe(true);
  // Secrets are redacted in every part.
  for (const name of Object.keys(files)) expect(strFromU8(files[name])).not.toContain(SECRET);
});
