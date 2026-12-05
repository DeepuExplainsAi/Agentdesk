import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { auditServer } from '../../scripts/audit/server';
import { fixtures } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';

test('onboarding selects all four real catalogs, preserves the selection across reload and remains keyboard accessible', async ({
  browser,
}) => {
  test.setTimeout(120000);
  const host = await auditServer('onboarding-languages');
  try {
    for (const width of [1440, 390]) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        extraHTTPHeaders: { Origin: host.base },
      });
      try {
        await fixtures(context.request, host.base, false);
        const page = await context.newPage();
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.goto(host.base);
        await page.locator('.onboarding-language').click();
        for (const locale of ['hi', 'es', 'de', 'en']) {
          const choice = page.locator('.language-wheel button[lang=' + locale + ']');
          await choice.focus();
          await page.keyboard.press('Enter');
          await expect(choice).toHaveAttribute('aria-pressed', 'true');
          await expect(page.locator('html')).toHaveAttribute('lang', locale);
          expect(await page.evaluate(() => localStorage.getItem('agentdesk:language'))).toBe(
            locale,
          );
          await page.reload();
          await expect(page.locator('html')).toHaveAttribute('lang', locale);
          await page.locator('.onboarding-language').click();
          await expect(page.locator('.language-wheel button[lang=' + locale + ']')).toHaveAttribute(
            'aria-pressed',
            'true',
          );
          expect((await auditPage(page)).findings, `${width}:${locale}:geometry`).toEqual([]);
          expect(
            (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
            `${width}:${locale}:axe`,
          ).toEqual([]);
        }
        await page.locator('.language-screen > button.primary').click();
        await expect(page.locator('.onboarding-auth input[type=email]')).toBeVisible();
        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    }
  } finally {
    host.close();
  }
});

test('enabled rotation and task preview retain prior context, block execution until fresh approval and expose working archive, edit, cancel and reload controls', async ({
  browser,
}) => {
  test.setTimeout(180000);
  const host = await auditServer('rotation-preview');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const { api } = await fixtures(context.request, host.base, false);
    const agent = await api('agent.create', { name: 'Task preview fixture', contextWindow: 1024 });
    const first = await api('message.send', {
      agentId: agent.id,
      text: 'Retain the first chat context. '.repeat(90),
      clientMessageId: 'preview-browser-first',
    });
    await expect
      .poll(
        async () =>
          (await api('workspace.snapshot')).deliveries.find((d: any) => d.id === first.id)?.status,
      )
      .toBe('complete');
    await context.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(host.base);
    await page.locator('.agent-hit').first().click();
    await page.locator('.agent-title').click();
    await page
      .locator('.editing-agent')
      .getByRole('button', { name: 'Advanced', exact: true })
      .click();
    for (const label of ['Agent starts new chats', 'Show the plan before long tasks']) {
      const control = page.getByRole('switch', { name: label, exact: true });
      await expect(control).toBeEnabled();
      await control.click();
      await expect(control).toHaveAttribute('aria-checked', 'true');
    }
    await page.getByRole('button', { name: 'Close side panel', exact: true }).click();
    const long = 'Review this direct task and its verification before doing any work. '
      .repeat(6)
      .trim();
    await page
      .getByRole('textbox', { name: 'Message Task preview fixture', exact: true })
      .fill(long);
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Task preview', exact: true })).toBeVisible();
    const snapshot = await api('workspace.snapshot');
    const pending = snapshot.deliveries.find((d: any) => d.text === long);
    expect(pending.status).toBe('held');
    expect(snapshot.messages.some((m: any) => m.deliveryId === pending.id)).toBe(false);
    const archive = snapshot.threads.find((t: any) => t.rotationSource === agent.id);
    expect(archive).toBeTruthy();
    expect(snapshot.messages.find((m: any) => m.id === first.id).conversationId).toBe(archive.id);
    await page
      .locator('.thread-strip')
      .getByRole('button', { name: archive.name, exact: true })
      .click();
    await expect(page.locator('#message-' + first.id)).toContainText(
      'Retain the first chat context.',
    );
    await page
      .locator('.thread-strip')
      .getByRole('button', { name: 'Main chat', exact: true })
      .click();
    await page.reload();
    await expect(page.getByRole('region', { name: 'Task preview', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Edit queued message', exact: true }).click();
    await page
      .getByRole('textbox', { name: 'Edit queued message', exact: true })
      .fill('Revised task with a new approval requirement.');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('.task-preview blockquote')).toHaveText(
      'Revised task with a new approval requirement.',
    );
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      if (await page.locator('.agent-hit').first().isVisible())
        await page.locator('.agent-hit').first().click();
      await expect(page.getByRole('region', { name: 'Task preview', exact: true })).toBeVisible();
      expect((await auditPage(page)).findings, `${width}:preview geometry`).toEqual([]);
      expect(
        (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
        `${width}:preview axe`,
      ).toEqual([]);
    }
    await page.getByRole('button', { name: 'Approve and run', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await api('workspace.snapshot')).deliveries.find((d: any) => d.id === pending.id)
            ?.status,
      )
      .toBe('complete');
    await expect(page.locator('.task-preview')).toHaveCount(0);
    const cancelled = await api('message.send', {
      agentId: agent.id,
      text: long,
      clientMessageId: 'preview-browser-cancel',
    });
    await expect(page.getByRole('button', { name: 'Cancel task', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel task', exact: true }).click();
    await expect
      .poll(async () =>
        (await api('workspace.snapshot')).deliveries.some((d: any) => d.id === cancelled.id),
      )
      .toBe(false);
    const final = await api('workspace.snapshot');
    expect(final.messages.some((m: any) => m.deliveryId === cancelled.id)).toBe(false);
    expect(final.agents.find((a: any) => a.id === agent.id)).toMatchObject({
      autoRotateContext: true,
      previewTasks: true,
    });
  } finally {
    await context.close();
    host.close();
  }
});
