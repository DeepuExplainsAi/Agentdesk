import { test, expect } from '@playwright/test';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { auditPage } from '../../scripts/audit/geometry';

test('phone sidebar menus retain an uncovered close control and restore the main toolbar', async ({
  browser,
}, info) => {
  const host = await auditServer('phone-sidebar-close');
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    extraHTTPHeaders: { Origin: host.base },
  });
  try {
    const session = await fixtureLogin(context.request, host.base);
    const r = await context.request.post(host.base + '/api/command', {
      headers: { 'X-CSRF-Token': session.csrf },
      data: { command: 'agent.create', input: { name: 'Sidebar teammate' } },
    });
    expect(r.ok()).toBe(true);
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    const toggle = page.getByRole('button', { name: 'Toggle sidebar', exact: true });
    await toggle.click();
    await expect(page.locator('aside.sidebar')).toBeVisible();
    await page.getByRole('button', { name: 'Sidebar filters', exact: true }).click();
    expect((await auditPage(page)).findings).toEqual([]);
    await page.screenshot({ path: info.outputPath('sidebar-open-filter.png') });
    await expect(toggle).toHaveCount(1);
    await toggle.focus();
    await toggle.press('Enter');
    await expect(page.locator('aside.sidebar')).toHaveCount(0);
    await expect(page.locator('.topbar')).toBeVisible();
    await toggle.click();
    await expect(page.locator('aside.sidebar')).toBeVisible();
    await toggle.click();
    await expect(page.locator('aside.sidebar')).toHaveCount(0);
  } finally {
    host.close();
    await context.close();
  }
});
