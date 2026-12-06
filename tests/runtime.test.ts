import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
it('streams an actual JSON-lines child process and persists before events', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-runtime-'));
  const c = new Core(new Store(dir));
  const runtime = new Runtime(c);
  try {
    const a = await c.execute('agent.create', { name: 'Ada' });
    const d = await c.execute('message.send', {
      agentId: a.id,
      clientMessageId: 'test-stream',
      text: 'hello',
    });
    let observed = false;
    const done = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('runtime timeout')), 10000);
      c.events.on('change', () => {
        const s = c.snapshot();
        if (s.messages.some((m) => m.status === 'streaming' && m.text.length > 0)) observed = true;
        if (c.getDelivery(d.id).status === 'complete') {
          clearTimeout(timeout);
          resolve();
        }
      });
    });
    await done;
    expect(observed).toBe(true);
    expect(c.snapshot().messages.at(-1)?.text).toContain('offline demo');
    expect(c.getDelivery(d.id).status).toBe('complete');
    expect(c.getDelivery(d.id).provider).toBe('demo');
    expect(c.snapshot().messages.at(-1)?.provider).toBe('demo');
  } finally {
    runtime.close();
    await new Promise((r) => setTimeout(r, 30));
    c.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 15000);
it('stops an in-flight subprocess without draining held messages', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-stop-'));
  const c = new Core(new Store(dir));
  const r = new Runtime(c);
  try {
    const a = await c.execute('agent.create', { name: 'Ada' });
    const d = await c.execute('message.send', {
      agentId: a.id,
      clientMessageId: 'stop-test',
      text: 'hello',
    });
    await new Promise((res) => setTimeout(res, 150));
    await c.execute('agent.interrupt', { id: a.id });
    await new Promise((res) => setTimeout(res, 100));
    expect(c.getDelivery(d.id).status).toBe('stopped');
    expect(c.snapshot().messages.at(-1)?.status).toBe('stopped');
  } finally {
    r.close();
    await new Promise((res) => setTimeout(res, 30));
    c.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
