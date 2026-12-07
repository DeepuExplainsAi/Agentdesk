import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, chat } from '../../scripts/audit/catalog';

test('real runner invocation outcomes render independently and survive reload', async ({
  browser,
}) => {
  const host = await auditServer('runner-closure');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, false);
    const provider = await data.api('runner.save', {
      name: 'Invocation fixture',
      command: process.execPath,
      args: [resolve('tests/fixtures/runner-events.mjs')],
      models: ['fixture'],
    });
    await data.api('agent.create', {
      name: 'Invocation fixture',
      provider: provider.id,
      model: 'fixture',
    });
    await data.api('settings.update', { showSteps: true });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.locator('.page-rail').waitFor();
    await chat({ page, base: host.base, ...data });
    await page.getByRole('button', { name: 'Open Invocation fixture', exact: true }).click();
    await page
      .getByRole('textbox', { name: 'Message Invocation fixture', exact: true })
      .fill('tools');
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    await expect(page.locator('.message.assistant')).toContainText('Fixture response');
    await expect(page.locator('.message.assistant')).toHaveClass(/complete/);
    const check = async () => {
      const trace = page.locator('.delivery-trace');
      if ((await trace.getAttribute('open')) === null) await trace.locator('summary').click();
      const steps = trace.locator('.work-steps li');
      await expect(steps).toHaveCount(5);
      for (const [index, outcome] of ['done', 'error', 'error', 'done', 'unknown'].entries()) {
        await expect(steps.nth(index)).toBeVisible();
        await expect(steps.nth(index)).toContainText(`${index + 1}. Runner tool`);
        await expect(steps.nth(index)).toContainText(outcome);
      }
    };
    await check();
    await page.reload();
    await page.locator('.page-rail').waitFor();
    await page.getByRole('button', { name: 'Open Invocation fixture', exact: true }).click();
    await check();
    mkdirSync('artifacts/review-hardening/r15/browser', { recursive: true });
    await page.screenshot({
      path: 'artifacts/review-hardening/r15/browser/runner-invocations.png',
      fullPage: true,
    });
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    host.close();
  }
});
