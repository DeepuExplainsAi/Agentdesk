import { it, expect, vi } from 'vitest';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { executeAgentTool } from '../server/agent-tools';

const CRON = {
  name: 'Queue check',
  prompt: 'Review',
  cron: '0 9 * * 1-5',
  timezone: 'Asia/Kolkata',
};

function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/queue-'))));
}

it('a message typed while a tool runs is queued, sent after the tool result, and never dropped', async () => {
  const core = workspace();
  const runtime = new Runtime(core);
  const order: string[] = [];
  try {
    core.store.put('providers', {
      id: 'queue-fixture',
      name: 'Local queue fixture',
      kind: 'runner',
      enabled: true,
      models: ['fixture'],
    });
    const lead = await core.execute('agent.create', {
      name: 'Lead',
      provider: 'queue-fixture',
      model: 'fixture',
    });
    runtime.external = async (a, d, delta) => {
      if (d.text === 'first') {
        order.push('first-starts');
        // The permission prompt holds this tool open until the owner answers.
        await executeAgentTool(core, a, d, 'schedule_task', CRON, 'hold-1');
        order.push('tool-result');
        delta('first reply');
      } else if (d.text === 'second') {
        order.push('second-starts');
        delta('second reply');
      } else delta('noise');
    };
    const first: any = await core.execute('message.send', {
      agentId: lead.id,
      text: 'first',
      clientMessageId: randomUUID(),
    });
    await vi.waitFor(() =>
      expect(
        core.store
          .all<any>('questions')
          .some((q) => q.status === 'pending' && /schedule_task/.test(q.text)),
      ).toBe(true),
    );
    const second: any = await core.execute('message.send', {
      agentId: lead.id,
      text: 'second',
      clientMessageId: randomUUID(),
    });
    // The second message is in the store and waiting, not started, while the tool is open.
    expect(
      core.store.db.prepare('SELECT data FROM messages WHERE data LIKE \'%"second"%\'').all()
        .length,
    ).toBeGreaterThan(0);
    expect(order).not.toContain('second-starts');
    const prompt = core.store
      .all<any>('questions')
      .find((q) => q.status === 'pending' && /schedule_task/.test(q.text));
    await core.execute('question.answer', { id: prompt.id, option: 0 });
    await vi.waitFor(
      () => {
        expect(core.getDelivery(first.id).status).toBe('complete');
        expect(core.getDelivery(second.id).status).toBe('complete');
      },
      { timeout: 15000 },
    );
    // Both replies arrived, in order: the first's tool result, then the second message's turn.
    expect(
      order.filter((x) => x === 'first-starts' || x === 'tool-result' || x === 'second-starts'),
    ).toEqual(['first-starts', 'tool-result', 'second-starts']);
    const texts = core
      .snapshot()
      .messages.filter((m) => m.conversationId === lead.id)
      .map((m) => m.text);
    expect(texts).toEqual(
      expect.arrayContaining(['first', 'second', 'first reply', 'second reply']),
    );
    expect(texts.indexOf('first reply')).toBeLessThan(texts.indexOf('second reply'));
  } finally {
    runtime.close();
    await runtime.settle();
    core.store.close();
  }
}, 30000);
