import { randomUUID } from 'node:crypto';
import { it, expect } from 'vitest';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { executeAgentTool } from '../server/agent-tools';
import { restoreWorkspace, workspaceBackup } from '../server/backup';

function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/b6-restore-'))));
}

const input = { name: 'Weekly review', prompt: 'Review', cron: '0 9 * * 1-5', timezone: 'UTC' };

async function waitForPending(core: Core) {
  for (let i = 0; i < 200; i++) {
    const q = core.store
      .all<any>('questions')
      .find((row) => row.status === 'pending' && /schedule_task/.test(row.text));
    if (q) return q;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error('no permission prompt appeared');
}

// A permission prompt answered through the real path (no continuation turn), then a backup.
it('a resolved permission question is valid for restore and import preview', async () => {
  const core = workspace();
  const lead = await core.execute('agent.create', { name: 'Lead' });
  const source = await core.execute('message.send', {
    agentId: lead.id,
    text: 'Make a schedule',
    clientMessageId: 'b6-' + randomUUID(),
  });
  core.delivery({ ...source, status: 'running' });
  const call = executeAgentTool(core, lead, source, 'schedule_task', input, 'c1');
  const question = await waitForPending(core);
  await core.execute('question.answer', { id: question.id, option: 0 });
  await call;

  const bundle = JSON.parse(JSON.stringify(workspaceBackup(core)));
  const row = bundle.data.questions.find((q: any) => q.id === question.id);
  expect(row.resolution).toBe('permission');
  expect(row.answerDeliveryId).toBeUndefined();

  const target = workspace();
  expect(() => restoreWorkspace(target, bundle, true)).not.toThrow();
  expect(() => restoreWorkspace(workspace(), bundle)).not.toThrow();
});
