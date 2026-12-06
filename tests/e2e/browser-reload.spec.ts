import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, states } from '../../scripts/audit/catalog';
import { browserLoginFixture } from '../fixtures/browser-login-server';

test('Reload page really navigates the hosted browser, not just recaptures its screenshot', async ({
  browser,
}) => {
  test.setTimeout(60000);
  const login = await browserLoginFixture();
  const host = await auditServer('reload-ui', { AGENTDESK_AUDIT_LOGIN_ORIGIN: login.base });
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, true);
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.locator('.page-rail').waitFor();
    await states
      .find((state) => state.id === 'browser-secure-input')!
      .open({ page, base: host.base, ...data, login });
    const before = login.pageLoads;
    expect(before).toBeGreaterThan(0);
    const screenshot = page.getByAltText('Live Chromium page screenshot. Click to interact.');
    await expect(screenshot).toBeVisible();
    const original = await screenshot.getAttribute('src');
    await page.getByRole('button', { name: 'Reload page', exact: true }).click();
    await expect.poll(() => login.pageLoads, { timeout: 5000 }).toBeGreaterThan(before);
    await expect(screenshot).not.toHaveAttribute('src', original!);
    await expect(page.getByRole('button', { name: 'Reload page', exact: true })).toBeEnabled();
    mkdirSync('artifacts/user-walkthrough/journeys', { recursive: true });
    await page.screenshot({ path: 'artifacts/user-walkthrough/journeys/browser-real-reload.png' });
  } finally {
    await context.close();
    host.close();
    await login.close();
  }
});
