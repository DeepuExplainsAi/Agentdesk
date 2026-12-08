import { test, expect } from '@playwright/test';
import { nav, fixtures } from '../../scripts/audit/catalog';
import { auditServer } from '../../scripts/audit/server';
import { resolve } from 'node:path';
import { mailFixture } from '../fixtures/mail-server';
test('Round 6 command runner streams live plans, side questions stay out of history, customer edits persist and draft autosave works', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const server = await auditServer('round6-depth');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: server.base } });
  try {
    const { api } = await fixtures(context.request, server.base, false);
    const p = await api('runner.save', {
      name: 'Command fixture',
      command: process.execPath,
      args: [resolve('tests/fixtures/command-agent.mjs')],
      models: ['fixture-model'],
    });
    const agent = await api('agent.create', {
      name: 'Depth agent',
      provider: p.id,
      model: 'fixture-model',
    });
    await api('agent.update', { id: agent.id, reviewAfterTurns: true });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(server.base);
    await page.locator('.agent-hit').first().click();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page
      .getByRole('navigation', { name: 'Settings sections' })
      .getByRole('button', { name: 'General', exact: true })
      .click();
    const reportedSteps = page.getByRole('switch', { name: 'Show agent steps', exact: true });
    await expect(reportedSteps).toHaveAttribute('aria-checked', 'false');
    await reportedSteps.click();
    await expect(reportedSteps).toHaveAttribute('aria-checked', 'true');
    expect((await api('workspace.snapshot')).settings.showSteps).toBe(true);
    await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
    await page.getByPlaceholder('Message Depth agent…').fill('fixture UI task');
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    await expect(
      page.locator('.conversation .message-text').filter({ hasText: /^Started: fixture UI task$/ }),
    ).toBeVisible();
    await expect(page.getByText('Live plan', { exact: true })).toBeVisible();
    await expect
      .poll(async () =>
        (await api('depth.list')).reviews.some(
          (r: any) => r.agentId === agent.id && r.status === 'pending',
        ),
      )
      .toBe(true);
    expect((await api('workspace.snapshot')).memories).toHaveLength(0);
    const n = (await api('workspace.snapshot')).messages.length;
    await page.getByRole('button', { name: 'Workspace tools', exact: true }).click();
    await page.getByLabel('Your question about this chat', { exact: true }).fill('A side question');
    await page.getByRole('button', { name: 'Ask side question', exact: true }).click();
    await expect(page.locator('[role="dialog"] .message-text')).toContainText('Started:');
    expect((await api('workspace.snapshot')).messages).toHaveLength(n);
    await page.getByLabel('Side question or helper task', { exact: true }).fill('A side question');
    await page.getByRole('button', { name: 'Run helper', exact: true }).click();
    await expect(page.getByText('Helper · complete', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
    await nav(page, 'CRM');
    await page.getByRole('button', { name: 'New customer', exact: true }).click();
    await page.getByLabel('Customer name', { exact: true }).fill('Browser customer');
    await page.getByLabel('Customer notes', { exact: true }).fill('Real local fixture');
    await page.getByRole('button', { name: 'Save customer', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Edit Browser customer', exact: true }),
    ).toBeVisible();
    await page.reload();
    await nav(page, 'CRM');
    await expect(page.getByText('Browser customer', { exact: true })).toBeVisible();
    await nav(page, 'Email');
    await page.getByRole('button', { name: 'Compose email', exact: true }).click();
    await page.getByLabel('Email recipient', { exact: true }).fill('fixture@example.test');
    await page.getByLabel('Email subject', { exact: true }).fill('Autosaved draft');
    await page.getByLabel('Email body', { exact: true }).fill('Unsent browser draft');
    await expect
      .poll(async () =>
        (await api('depth.list')).mailDrafts.some(
          (d: any) => d.subject === 'Autosaved draft' && d.text === 'Unsent browser draft',
        ),
      )
      .toBe(true);
    await page.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Autosaved draft', exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    try {
      await context.close();
    } finally {
      server.close();
    }
  }
});
test('Round 6 mailbox UI reads a real local IMAP fixture as inert text and sends only after explicit compose submission', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const fixture = await mailFixture();
  const server = await auditServer('round6-mail', { AGENTDESK_ALLOW_LOCAL_MAIL: '1' });
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: server.base } });
  try {
    const { api } = await fixtures(context.request, server.base, false);
    await api('agent.create', { name: 'Mail reader' });
    await api('mail.configure', {
      host: '127.0.0.1',
      imapPort: fixture.imapPort,
      smtpPort: fixture.smtpPort,
      user: 'owner@example.test',
      password: 'fixture-only',
      tls: false,
    });
    await api('mail.sync');
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(server.base);
    await nav(page, 'Email');
    await page
      .getByRole('button', { name: 'Fixture message Fixture <sender@example.test>', exact: false })
      .click();
    await expect(page.locator('.mail-plain')).toContainText('<script>untrusted</script>');
    expect(await page.locator('.mail-plain script').count()).toBe(0);
    expect(fixture.received).toHaveLength(0);
    await page.getByRole('button', { name: 'Compose email', exact: true }).click();
    await page.getByLabel('Email recipient', { exact: true }).fill('fixture@example.test');
    await page.getByLabel('Email subject', { exact: true }).fill('Explicit send');
    await page.getByLabel('Email body', { exact: true }).fill('Fixture wire send');
    await page.getByRole('button', { name: 'Send email', exact: true }).click();
    await expect.poll(() => fixture.received.length).toBe(1);
    expect(errors).toEqual([]);
  } finally {
    try {
      await context.close();
    } finally {
      server.close();
      await fixture.close();
    }
  }
});
