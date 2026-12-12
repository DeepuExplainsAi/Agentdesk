import { randomUUID } from 'node:crypto';
import { it, expect } from 'vitest';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { executeAgentTool } from '../server/agent-tools';

const LABELS = ['Allow once', 'Always allow for this session', 'Deny'];

function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/permission-'))));
}

async function setup(core: Core) {
  const lead = await core.execute('agent.create', { name: 'Lead' });
  const source = await core.execute('message.send', {
    agentId: lead.id,
    text: 'Make a schedule',
    clientMessageId: 'permission-source-' + randomUUID(),
  });
  core.delivery({ ...source, status: 'running' });
  return { lead, source };
}

const input = (name: string) => ({
  name,
  prompt: 'Review the open items',
  cron: '0 9 * * 1-5',
  timezone: 'Asia/Kolkata',
});

// agent.create also leaves an intro question pending, so match the permission prompt by its text.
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

it('the prompt names the tool and the exact action on one line, with exactly three choices', async () => {
  const core = workspace();
  try {
    const { lead, source } = await setup(core);
    const call = executeAgentTool(
      core,
      lead,
      source,
      'schedule_task',
      input('Weekly review'),
      'c1',
    );
    const question = await waitForPending(core);
    expect(question.options.map((o: any) => o.label)).toEqual(LABELS);
    expect(question.text).toMatch(/schedule_task/);
    expect(question.text).toMatch(/Weekly review/);
    // Review 2: the durable question keeps only the action name and target. The cron stays in the audit trail.
    expect(question.text).not.toMatch(/0 9 \* \* 1-5/);
    expect(question.text.includes('\n')).toBe(false);
    await core.execute('question.answer', { id: question.id, option: 2 }).catch(() => {});
    await call.catch(() => {});
  } finally {
    core.store.close();
  }
});

it('Allow once runs the tool for this call only; the next call prompts again', async () => {
  const core = workspace();
  try {
    const { lead, source } = await setup(core);
    const first = executeAgentTool(core, lead, source, 'schedule_task', input('First'), 'a1');
    const q1 = await waitForPending(core);
    await core.execute('question.answer', { id: q1.id, option: 0 });
    await first;
    expect(core.store.all('routines').length).toBe(1);
    const second = executeAgentTool(core, lead, source, 'schedule_task', input('Second'), 'a2');
    const q2 = await waitForPending(core);
    expect(q2.id).not.toBe(q1.id);
    await core.execute('question.answer', { id: q2.id, option: 2 }).catch(() => {});
    await second.catch(() => {});
  } finally {
    core.store.close();
  }
});

it('Always allow for this session runs later calls of the same tool without a new prompt', async () => {
  const core = workspace();
  try {
    const { lead, source } = await setup(core);
    const first = executeAgentTool(core, lead, source, 'schedule_task', input('Alpha'), 'b1');
    const q1 = await waitForPending(core);
    await core.execute('question.answer', { id: q1.id, option: 1 });
    await first;
    await executeAgentTool(core, lead, source, 'schedule_task', input('Beta'), 'b2');
    expect(
      core.store
        .all<any>('questions')
        .filter((q) => q.status === 'pending' && /schedule_task/.test(q.text)).length,
    ).toBe(0);
    expect(core.store.all('routines').length).toBe(2);
  } finally {
    core.store.close();
  }
});

it('Deny ends the call with cancelled by user and the tool never runs', async () => {
  const core = workspace();
  try {
    const { lead, source } = await setup(core);
    const call = executeAgentTool(core, lead, source, 'schedule_task', input('Denied'), 'd1');
    const q = await waitForPending(core);
    await core.execute('question.answer', { id: q.id, option: 2 });
    let message = '';
    let value: unknown;
    try {
      value = await call;
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toBe('cancelled by user');
    expect(value).toBeUndefined();
    expect(core.store.all('routines').length).toBe(0);
  } finally {
    core.store.close();
  }
});
