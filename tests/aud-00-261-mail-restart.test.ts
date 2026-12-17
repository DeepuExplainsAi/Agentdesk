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
import { registerMcp } from '../server/mcp-client';
import { registerMcpOAuth } from '../server/mcp-oauth';
import { mailFixture } from './fixtures/mail-server';

// Spec file 00, row 261 (Mailbox Idempotent Sync Projection): a sync run again after a restart gives the same
// mailbox projection, with no duplicates. Uses the local mail fixture; the retention pruner is not in this test.
function boot(dir: string) {
  const core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  const secrets = new Secrets(core.store);
  registerProviders(core, secrets, runtime, {});
  const depth = new Depth(core, runtime);
  new MailService(core, secrets, depth);
  registerMcp(core, secrets);
  registerMcpOAuth(core, secrets);
  return { core, runtime, depth };
}

it('a sync repeated after a restart leaves the same messages, with no duplicates', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_MAIL', '1');
  vi.stubEnv('AGENTDESK_DEMO_DELAY_MS', '0');
  const dir = mkdtempSync(join(tmpdir(), 'ad-mail-restart-'));
  const fixture = await mailFixture();
  try {
    const first = boot(dir);
    await first.core.execute('mail.configure', {
      host: '127.0.0.1',
      imapPort: fixture.imapPort,
      smtpPort: fixture.smtpPort,
      user: 'owner@example.test',
      password: 'fixture-mail-password',
      tls: false,
    });
    const r1 = await first.core.execute('mail.sync');
    const ids1 = first.core.store.all<any>('mailMessages').map((m) => m.id).sort();
    expect(r1.messages).toBe(2);
    first.runtime.close();
    first.depth.close();
    await new Promise((r) => setTimeout(r, 25));
    first.core.store.close();

    const second = boot(dir);
    const r2 = await second.core.execute('mail.sync');
    const ids2 = second.core.store.all<any>('mailMessages').map((m) => m.id).sort();
    expect(r2.messages).toBe(2);
    expect(ids2).toEqual(ids1);
    expect(new Set(ids2).size).toBe(ids2.length);
    second.runtime.close();
    second.depth.close();
    await new Promise((r) => setTimeout(r, 25));
    second.core.store.close();
  } finally {
    await fixture.close();
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
}, 30000);
