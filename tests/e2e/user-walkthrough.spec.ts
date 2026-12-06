import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { nav } from '../../scripts/audit/catalog';

// Deliberately no API seeding or command calls: these journeys begin at the owner
// form and verify what a person can see after real UI saves and reloads.
for (const width of [1440, 1024, 390]) {
  test(`user walkthrough: onboarding, chat and customer lifecycle at ${width}px`, async ({
    browser,
  }) => {
    test.setTimeout(180000);
    const host = await auditServer('ui-walkthrough-' + width);
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 900 },
      extraHTTPHeaders: { Origin: host.base },
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const capture = async (name: string) => {
      mkdirSync('artifacts/user-walkthrough/journeys', { recursive: true });
      await page.screenshot({
        path: `artifacts/user-walkthrough/journeys/${width}-${name}.png`,
        fullPage: true,
      });
    };
    const openAgent = async () => {
      await page.locator('.conversation,.creating-agent').first().waitFor({ state: 'attached' });
      if (!(await page.locator('aside.sidebar').isVisible()))
        await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
      await page.getByRole('button', { name: 'Open Nila', exact: true }).click();
    };
    const customerRow = () =>
      page.locator('.crm-table tbody tr').filter({ hasText: 'Walkthrough customer' });
    try {
      await page.goto(host.base);
      await expect(page.getByRole('heading', { name: 'Create owner account' })).toBeVisible();
      await page.getByRole('button', { name: 'Create owner', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Create owner account' })).toBeVisible();
      await page.getByLabel('Email', { exact: true }).fill('walkthrough@example.test');
      await page.getByLabel('Password', { exact: true }).fill('Local-walkthrough-password-945!');
      await page.getByRole('button', { name: 'Create owner', exact: true }).click();
      await page.getByRole('button', { name: /^Use free models/ }).click();
      await page.getByLabel('Name', { exact: true }).fill('Nila');
      await page
        .getByLabel('What should this agent help with?', { exact: true })
        .fill('Local planning walkthrough');
      await page.getByRole('button', { name: 'Create agent', exact: true }).click();
      await expect(page.getByRole('textbox', { name: 'Message Nila', exact: true })).toBeVisible();
      await page
        .getByRole('textbox', { name: 'Message Nila', exact: true })
        .fill('Prepare a local walkthrough plan.');
      await page.getByRole('button', { name: 'Send message', exact: true }).click();
      await expect(page.locator('.message.assistant.complete')).toContainText('Offline demo', {
        timeout: 20000,
      });
      await capture('chat');
      await page.reload();
      await openAgent();
      await expect(page.locator('.message.user')).toContainText(
        'Prepare a local walkthrough plan.',
      );
      await expect(page.locator('.message.assistant.complete')).toContainText('Offline demo');

      await nav(page, 'CRM');
      await page.getByRole('button', { name: 'New customer', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'New customer', exact: true });
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Tab');
      await expect
        .poll(() => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')))
        .toBe(true);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'New customer', exact: true })).toBeFocused();
      await page.getByRole('button', { name: 'New customer', exact: true }).click();
      await dialog.getByRole('button', { name: 'Save customer', exact: true }).click();
      await expect(dialog).toBeVisible();
      // Browser-native required validation must keep the form open, not silently save.
      await expect(dialog.locator('input:invalid')).toHaveCount(1);
      await dialog.getByLabel('Customer name', { exact: true }).fill('Walkthrough customer');
      await dialog.getByLabel('Customer email', { exact: true }).fill('customer@example.test');
      await dialog.getByLabel('Customer notes', { exact: true }).fill('Created through visible UI');
      await dialog
        .getByLabel('Customer tags', { exact: true })
        .fill('walkthrough, local, semi;colon');
      await dialog.getByRole('button', { name: 'Save customer', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await expect(customerRow()).toContainText('customer@example.test');
      await page.reload();
      await nav(page, 'CRM');
      await expect(customerRow()).toContainText('Created through visible UI');
      await customerRow()
        .getByRole('button', { name: 'Edit Walkthrough customer', exact: true })
        .click();
      const editor = page.getByRole('dialog');
      await editor.getByLabel('Customer notes', { exact: true }).fill('Updated through visible UI');
      // Deliberate local network fault: a failed save must retain the draft and
      // show an understandable error; the next real UI retry must persist it.
      let failSave = true;
      await page.route('**/api/command', async (route) => {
        if (route.request().postDataJSON()?.command === 'customer.save' && failSave) {
          failSave = false;
          await route.fulfill({
            status: 503,
            json: { error: 'Local walkthrough save unavailable' },
          });
        } else await route.continue();
      });
      await editor.getByRole('button', { name: 'Save customer', exact: true }).click();
      await expect(page.locator('.toast[role="status"]')).toHaveText(
        'Local walkthrough save unavailable',
      );
      await expect(editor.getByLabel('Customer notes', { exact: true })).toHaveValue(
        'Updated through visible UI',
      );
      await expect(customerRow()).toContainText('Created through visible UI');
      await capture('save-error-draft-retained');
      await editor.getByRole('button', { name: 'Save customer', exact: true }).click();
      await expect(editor).toHaveCount(0);
      await expect(customerRow()).toContainText('Updated through visible UI');
      const notice = page.locator('.toast[role="status"]');
      if (await notice.isVisible()) await notice.getByRole('button').click();
      await page
        .getByRole('textbox', { name: 'Search customers', exact: true })
        .fill('not-a-customer');
      await expect(page.locator('.crm-table tbody tr')).toHaveCount(0);
      await page.getByRole('textbox', { name: 'Search customers', exact: true }).fill('');
      await expect(customerRow()).toHaveCount(1);
      await page.getByRole('button', { name: 'Add filter', exact: true }).click();
      await page.getByLabel('Filter column', { exact: true }).selectOption('tags');
      await page.getByLabel('Contains value', { exact: true }).fill('walkthrough');
      await expect(customerRow()).toHaveCount(1);
      await page.getByLabel('Contains value', { exact: true }).fill('missing-tag');
      await expect(page.locator('.crm-table tbody tr')).toHaveCount(0);
      await page.getByRole('button', { name: 'Clear filter', exact: true }).click();
      await expect(customerRow()).toHaveCount(1);
      await page.locator('.crm-columns summary').click();
      await expect(page.locator('.crm-columns').getByLabel('Name', { exact: true })).toBeDisabled();
      for (const column of ['Email', 'Tags', 'Notes', 'Updated']) {
        await page.locator('.crm-columns').getByLabel(column, { exact: true }).uncheck();
        await expect(
          page.getByRole('button', { name: 'Sort by ' + column, exact: true }),
        ).toHaveCount(0);
        await page.locator('.crm-columns').getByLabel(column, { exact: true }).check();
        await expect(
          page.getByRole('button', { name: 'Sort by ' + column, exact: true }),
        ).toBeVisible();
      }
      await page.locator('.crm-columns summary').click();
      expect(
        await customerRow()
          .locator('.crm-row-actions')
          .evaluate((element) => element.getBoundingClientRect().width),
      ).toBeGreaterThanOrEqual(160);
      await capture('customer');
      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Export customers CSV', exact: true }).click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toBe('customers.csv');
      const stream = await download.createReadStream();
      const chunks: Buffer[] = [];
      for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
      const csv = Buffer.concat(chunks).toString('utf8');
      expect(csv).toContain('Updated through visible UI');
      await customerRow()
        .getByRole('button', { name: 'Delete Walkthrough customer', exact: true })
        .click();
      await expect(customerRow()).toHaveCount(0);
      await page.reload();
      await nav(page, 'CRM');
      await expect(customerRow()).toHaveCount(0);
      await page
        .getByLabel('Import customers CSV', { exact: true })
        .setInputFiles({ name: 'customers.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
      await expect(customerRow()).toContainText('Updated through visible UI');
      await page.reload();
      await nav(page, 'CRM');
      await expect(customerRow()).toContainText('customer@example.test');
      await expect(customerRow()).toContainText('semi;colon');
      await customerRow()
        .getByRole('button', { name: 'Edit Walkthrough customer', exact: true })
        .click();
      await expect(
        page.getByRole('dialog').getByLabel('Customer tags', { exact: true }),
      ).toHaveValue('walkthrough, local, semi;colon');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Payments', exact: true }).click();
      await expect(page.locator('.crm-payment-empty button')).toBeDisabled();
      await capture('payments-disabled');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
      host.close();
    }
  });
}
