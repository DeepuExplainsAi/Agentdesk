import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { Depth } from '../server/depth';
import { MailService } from '../server/mail';
import { WorkflowTriggers } from '../server/workflow-triggers';
import { emailEvent } from '../shared/workflow-event-adapters';
import { mailFixture } from './fixtures/mail-server';

// Spec file 00, row 253: a new mail message is an email event for every enabled email trigger.
function boot(dir: string) {
  const core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  const secrets = new Secrets(core.store);
  registerProviders(core, secrets, runtime, {});
  const depth = new Depth(core, runtime);
  const mail = new MailService(core, secrets, depth);
  return { core, mail, secrets };
}

it('emits one event for each new message and none when the same mail syncs again', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_MAIL', '1');
  vi.stubEnv('AGENTDESK_DEMO_DELAY_MS', '0');
  const dir = mkdtempSync(join(tmpdir(), 'ad-mail-trigger-'));
  const fixture = await mailFixture();
  try {
    const { core, mail } = boot(dir);
    const seen: { messageId: string; from: string }[] = [];
    mail.onNewMessage = (m) => seen.push(m);
    await core.execute('mail.configure', {
      host: '127.0.0.1',
      imapPort: fixture.imapPort,
      smtpPort: fixture.smtpPort,
      user: 'owner@example.test',
      password: 'fixture-mail-password',
      tls: false,
    });
    const first = await core.execute('mail.sync');
    expect(first.messages).toBeGreaterThan(0);
    expect(seen.length).toBe(first.messages);
    const again = await core.execute('mail.sync');
    expect(again.messages).toBe(first.messages);
    expect(seen.length).toBe(first.messages);
    mail.close();
  } finally {
    await fixture.close?.();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('dispatches a new mail message only to enabled email triggers', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mail-dispatch-'));
  try {
    const { core } = boot(dir);
    const triggers = new WorkflowTriggers(core);
    core.store.put('workflowTriggers', { id: 't-email', workflowId: 'w1', kind: 'email', enabled: true, cron: '', timezone: 'UTC' });
    core.store.put('workflowTriggers', { id: 't-off', workflowId: 'w1', kind: 'email', enabled: false, cron: '', timezone: 'UTC' });
    core.store.put('workflowTriggers', { id: 't-chat', workflowId: 'w1', kind: 'chat', enabled: true, cron: '', timezone: 'UTC' });
    const spy = vi.spyOn(triggers, 'event').mockResolvedValue(null);
    await triggers.dispatchEmail({ messageId: 'm1', from: 'a@example.test' });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('t-email', emailEvent({ messageId: 'm1', from: 'a@example.test' }));
    core.store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
