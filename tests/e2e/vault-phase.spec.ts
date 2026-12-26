import { test, expect } from '@playwright/test';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { nav } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';
for (const width of [1440, 1024, 390])
  test(`vault typed counts and new-item type choices persist without exposing secrets at ${width}`, async ({
    browser,
  }, info) => {
    const host = await auditServer('vault-phase');
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      extraHTTPHeaders: { Origin: host.base },
    });
    try {
      const session = await fixtureLogin(context.request, host.base);
      const api = async (command: string, input: unknown = {}) => {
        const r = await context.request.post(host.base + '/api/command', {
          headers: { 'X-CSRF-Token': session.csrf },
          data: { command, input },
        });
        expect(r.ok(), await r.text()).toBe(true);
        return (await r.json()).result;
      };
      const page = await context.newPage();
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      await nav(page, 'Vault');
      await page.getByRole('button', { name: 'Choose new saved item type', exact: true }).click();
      await page
        .getByRole('group', { name: 'Choose new saved item type' })
        .getByRole('button', { name: 'API keys', exact: true })
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('combobox', { name: 'Type', exact: true })).toHaveValue(
        'apiKey',
      );
      await expect(
        dialog.getByRole('button', {
          name: 'Coming soon — agent-readable API-key file',
          exact: true,
        }),
      ).toBeDisabled();
      await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill('Local test key');
      await dialog.locator('input[type=password]').fill('disposable-fixture-secret');
      await dialog.locator('button[type=submit],footer button.primary').click();
      await expect(dialog).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'API keys 1', exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'API keys 1', exact: true }).click();
      await expect(page.locator('.record-title')).toHaveCount(1);
      expect(JSON.stringify(await api('workspace.snapshot'))).not.toContain(
        'disposable-fixture-secret',
      );
      await expect(page.locator('body')).not.toContainText('disposable-fixture-secret');
      await expect(page.getByRole('button', { name: 'Logins 0', exact: true })).toBeVisible();
      expect((await auditPage(page)).findings).toEqual([]);
      await page.screenshot({ path: info.outputPath(`vault-typed-${width}.png`), fullPage: true });
      await page.reload();
      await nav(page, 'Vault');
      await expect(page.getByRole('button', { name: 'API keys 1', exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Logins 0', exact: true }).click();
      await expect(page.locator('.record-title')).toHaveCount(0);
      await page.getByRole('button', { name: 'Add item', exact: true }).click();
      await expect(dialog.getByRole('combobox', { name: 'Type', exact: true })).toHaveValue(
        'login',
      );
      await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(dialog).toHaveCount(0);
    } finally {
      host.close();
      await context.close();
    }
  });

test('a committed vault creation retries refresh without duplicating or retaining plaintext', async ({
  browser,
}) => {
  const host = await auditServer('vault-refresh-retry');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    await fixtureLogin(context.request, host.base);
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await nav(page, 'Vault');
    await page.getByRole('button', { name: 'Add item', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill('Retry-safe fixture');
    await dialog.locator('input[type=password]').fill('disposable-refresh-secret');
    let saves = 0,
      fail = true;
    await page.route('**/api/command', async (route) => {
      const command = route.request().postDataJSON().command;
      if (command === 'vault.save') saves++;
      if (command === 'workspace.snapshot' && saves && fail) {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Fixture vault refresh interrupted' }),
        });
        return;
      }
      await route.continue();
    });
    await dialog.locator('footer button.primary').click();
    await expect(dialog.getByRole('alert')).toContainText('Fixture vault refresh interrupted');
    await expect(dialog.locator('input[type=password]')).toHaveValue('');
    await expect(dialog.locator('footer button.primary')).toBeDisabled();
    const close = dialog.locator('header button');
    const retry = dialog.getByRole('button', { name: 'Refresh', exact: true });
    await close.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(retry).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(close).toBeFocused();
    fail = false;
    await retry.click();
    await expect(dialog).toHaveCount(0);
    expect(saves).toBe(1);
    await expect(
      page.locator('.record-title').filter({ hasText: 'Retry-safe fixture' }),
    ).toHaveCount(1);
  } finally {
    host.close();
    await context.close();
  }
});
