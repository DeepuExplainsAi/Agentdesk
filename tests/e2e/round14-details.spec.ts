import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, chat } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';
import { Core } from '../../server/core';
import { Store } from '../../server/db';
import type { Delivery, Message } from '../../shared/types';

test('persisted trace details, quiet answer grouping, reported zero limits and Arabic RTL render at three widths', async ({
  browser,
}) => {
  test.setTimeout(120000);
  const host = await auditServer('round14-details');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, false);
    const agent = await data.api('agent.create', { name: 'Depth display fixture' });
    // Fixture-only persistence into an isolated database, not an application API/backdoor.
    const core = new Core(new Store(host.dir));
    try {
      const now = Date.now();
      const delivery: Delivery = {
        id: 'trace-fixture',
        agentId: agent.id,
        conversationId: agent.id,
        clientMessageId: 'trace-fixture',
        text: 'Inspect local fixture',
        status: 'complete',
        queueOrder: 0,
        createdAt: now,
        lane: 'main',
        workSteps: [
          {
            id: 'step-one',
            sequence: 1,
            tool: 'local.lookup',
            inputShape: { query: 'string' },
            outcome: 'done',
            startedAt: now,
            durationMs: 12,
          },
          {
            id: 'step-two',
            sequence: 2,
            tool: 'local.action',
            inputShape: { items: { type: 'array', length: 2 } },
            outcome: 'error',
            startedAt: now,
            durationMs: 34,
          },
        ],
      };
      core.delivery(delivery);
      const message: Message = {
        id: 'trace-answer',
        deliveryId: delivery.id,
        agentId: agent.id,
        conversationId: agent.id,
        role: 'assistant',
        text: 'Visible prior answer',
        status: 'complete',
        pinned: false,
        createdAt: now,
      };
      core.message(message);
      core.delivery({
        ...delivery,
        id: 'quiet-fixture',
        clientMessageId: 'quiet-fixture',
        createdAt: now + 1,
        quiet: true,
        suppressNotification: true,
        workSteps: [],
      });
      core.message({
        ...message,
        id: 'quiet-answer',
        deliveryId: 'quiet-fixture',
        text: 'Unchanged quiet answer',
        createdAt: now + 1,
      });
      const provider = core.require<any>('providers', 'demo');
      for (const [id, name, remaining, reportedAt] of [
        ['zero', 'Reported zero', 0, now],
        ['half', 'Reported half', 5, now],
        ['invalid', 'Invalid report', 11, now],
        ['stale', 'Stale report', 5, now - 360000],
      ] as const)
        core.store.put('providers', {
          ...provider,
          id,
          name,
          limits: { remaining, total: 10, reportedAt },
        });
    } finally {
      core.store.close();
    }
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.locator('.page-rail').waitFor();
    await chat({ page, base: host.base, ...data });
    mkdirSync('artifacts/round14/details', { recursive: true });
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await chat({ page, base: host.base, ...data });
      const quiet = page.locator('details.quiet-run');
      await expect(quiet).toHaveCount(1);
      await expect(quiet).not.toHaveAttribute('open', '');
      await expect(quiet.locator('p')).toBeHidden();
      await quiet.locator('summary').click();
      await expect(quiet.locator('p')).toBeVisible();
      await expect(quiet).toContainText('Unchanged quiet answer');
      await quiet.locator('summary').click();
      const trace = page.locator('.delivery-trace');
      if ((await trace.getAttribute('open')) === null) await trace.locator('summary').click();
      await expect(trace.locator('.work-steps li')).toHaveCount(2);
      await expect(trace.locator('.work-steps li').first()).toBeVisible();
      await expect(trace.locator('.work-steps li').nth(0)).toContainText('1. local.lookup');
      await expect(trace.locator('.work-steps li').nth(1)).toContainText('34 ms');
      await expect(page.locator('.reported-limit')).toHaveCount(2);
      await expect(
        page.getByRole('button', { name: 'Reported zero: 0% remaining', exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Reported half: 50% remaining', exact: true }),
      ).toBeVisible();
      // Force the normal command->snapshot path while the disclosure is open.
      const refreshed = page.waitForResponse(async (response) => {
        if (!response.url().endsWith('/api/command')) return false;
        try {
          return response.request().postDataJSON()?.command === 'workspace.snapshot';
        } catch {
          return false;
        }
      });
      await data.api('settings.update', { workspaceName: 'Disclosure refresh ' + width });
      await refreshed;
      await expect(trace.locator('.work-steps li').first()).toBeVisible();
      expect((await auditPage(page)).findings).toEqual([]);
      expect(
        (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
          .violations,
      ).toEqual([]);
      await expect(trace.locator('.work-steps li').first()).toBeVisible();
      await page.screenshot({
        path: 'artifacts/round14/details/trace-quiet-limits-' + width + '.png',
      });
    }
    await page.evaluate(() => localStorage.setItem('agentdesk:language', 'ar'));
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await chat({ page, base: host.base, ...data });
      expect((await auditPage(page)).findings).toEqual([]);
      expect(
        (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
          .violations,
      ).toEqual([]);
      await page.screenshot({ path: 'artifacts/round14/details/arabic-' + width + '.png' });
    }
  } finally {
    await context.close();
    host.close();
  }
});
