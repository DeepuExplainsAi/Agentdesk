import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { registerDiagnostics } from '../server/diagnostics';

it('the export and the one-turn view are reachable as owner commands', async () => {
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'agentdesk-diag-cmd-'))));
  registerDiagnostics(core);
  try {
    const out: any = await core.execute('diagnostics.export', {});
    expect(out.filename).toMatch(/^agentdesk-diagnostics-\d{4}-\d{2}-\d{2}\.zip$/);
    const files = unzipSync(Buffer.from(out.base64, 'base64'));
    expect(Object.keys(files)).toContain('version.json');
    const agent = await core.execute('agent.create', { name: 'Cmd' });
    const message: any = await core.execute('message.send', {
      agentId: agent.id,
      text: 'hello',
      clientMessageId: 'cmd-steps',
    });
    const steps: any = await core.execute('turn.steps', { deliveryId: message.id });
    expect(steps.deliveryId).toBe(message.id);
    expect(Array.isArray(steps.steps)).toBe(true);
    expect(strFromU8(files['version.json'])).not.toContain('hello');
  } finally {
    core.store.close();
  }
});
