import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { it, expect } from 'vitest';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Workflows } from '../server/workflows';
import { commandSchemas } from '../shared/contracts';

// 0.96.7 delta (DLT-ACT-017 / DLT-FEAT-10): workflow.email.output.configure chooses the outbound email
// action (reply or new email) and its delivery (draft or auto-send).
function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/email-output-'))));
}

it('the Action ID accepts only the named actions and deliveries', () => {
  const schema = (commandSchemas as any)['workflow.email.output.configure'];
  expect(schema).toBeTruthy();
  expect(schema.safeParse({ id: 'w1', action: 'reply', delivery: 'draft' }).success).toBe(true);
  expect(schema.safeParse({ id: 'w1', action: 'new_email', delivery: 'auto_send' }).success).toBe(true);
  expect(schema.safeParse({ id: 'w1', action: 'forward', delivery: 'draft' }).success).toBe(false);
  expect(schema.safeParse({ id: 'w1', action: 'reply', delivery: 'send_later' }).success).toBe(false);
});

it('stores the output choice on the workflow', async () => {
  const core = workspace();
  const runtime = new Runtime(core);
  const workflows = new Workflows(core, runtime);
  const wf = await core.execute('workflow.create', { name: 'Mail out' });
  await core.execute('workflow.email.output.configure', { id: wf.id, action: 'new_email', delivery: 'draft' });
  expect(core.require<any>('workflows', wf.id).emailOutput).toEqual({ action: 'new_email', delivery: 'draft' });
  workflows.close();
  runtime.close();
  await new Promise((res) => setTimeout(res, 20));
  core.store.close();
});
