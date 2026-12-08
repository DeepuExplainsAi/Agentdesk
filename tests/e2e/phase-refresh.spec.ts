import { test, expect } from '@playwright/test';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { nav } from '../../scripts/audit/catalog';

test('usage refresh acknowledges identical data even when the visible timestamp cannot advance', async ({
  browser,
}) => {
  const host = await auditServer('usage-same-time');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    await fixtureLogin(context.request, host.base);
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date());
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await nav(page, 'Usage');
    const status = page.locator('.usage-collection').getByRole('status');
    await expect(status).toContainText('Refresh 1');
    const original = await status.textContent();
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await expect(status).toContainText('Refresh 2');
    expect(await status.textContent()).not.toBe(original);
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await expect(status).toContainText('Refresh 3');
  } finally {
    host.close();
    await context.close();
  }
});
