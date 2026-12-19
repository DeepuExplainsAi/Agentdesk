import { randomUUID } from 'node:crypto';
import { it, expect } from 'vitest';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { executeAgentTool } from '../server/agent-tools';

function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/stop-permission-'))));
}

const input = {
  name: 'Weekly review',
  prompt: 'Review the open items',
  cron: '0 9 * * 1-5',
  timezone: 'Asia/Kolkata',
};

async function waitForPending(core: Core) {
  for (let i = 0; i < 200; i++) {
    const pending = core.store
      .all<any>('questions')
      .find((q) => q.status === 'pending' && /schedule_task/.test(q.text));
    if (pending) return pending;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error('no permission prompt appeared');
}

it('a stopped turn cancels its permission wait, runs nothing and installs no session grant', async () => {
  const core = workspace();
  const lead = await core.execute('agent.create', { name: 'Lead' });
  const source = await core.execute('message.send', {
    agentId: lead.id,
    text: 'Make a schedule',
    clientMessageId: 'stop-source-' + randomUUID(),
  });
  core.delivery({ ...source, status: 'running' });

  const call = executeAgentTool(core, lead, source, 'schedule_task', input, 'c1').then(
    () => 'ran',
    (e: Error) => e,
  );
  const question = await waitForPending(core);

  await core.execute('agent.interrupt', { id: lead.id });
  const outcome = await Promise.race([
    call,
    new Promise((r) => setTimeout(() => r('still waiting'), 2000)),
  ]);

  // The wait ends with an error, not a hang; the action never ran; no grant exists.
  expect(outcome).toBeInstanceOf(Error);
  expect(core.store.all<any>('routines').filter((r) => r.name === input.name)).toHaveLength(0);
  expect(core.sessionAllowances.size).toBe(0);
  expect(core.permissionWaiters.size).toBe(0);
  expect(core.store.get<any>('questions', question.id).status).not.toBe('pending');
});
