import { test, expect, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { nav } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';

for (const width of [1440, 1024, 390])
  test(`library attachment search, folder recovery, view persistence and truthful dashboard at ${width}`, async ({
    browser,
  }, testInfo) => {
    const host = await auditServer('library');
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      extraHTTPHeaders: { Origin: host.base },
    });
    try {
      const session = await fixtureLogin(context.request, host.base);
      const api = async (command: string, input: unknown = {}) => {
        const response = await context.request.post(host.base + '/api/command', {
          headers: { 'X-CSRF-Token': session.csrf },
          data: { command, input },
        });
        expect(response.ok(), await response.text()).toBe(true);
        return (await response.json()).result;
      };
      const alpha = await api('agent.create', { name: 'Alpha files' });
      const beta = await api('agent.create', { name: 'Beta files' });
      await api('message.send', {
        agentId: beta.id,
        text: 'Store beta attachment',
        clientMessageId: 'beta-file',
        attachments: [{ name: 'beta.txt', size: 3, content: 'data:text/plain;base64,YmV0' }],
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      await page.locator('.conversation,.creating-agent').first().waitFor({ state: 'attached' });
      if (!(await page.locator('aside.sidebar').isVisible()))
        await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
      await page.locator('.agent-hit').filter({ hasText: 'Alpha files' }).click();
      await page.locator('.composer input[type=file]').setInputFiles({
        name: 'alpha.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('alpha attachment'),
      });
      await page
        .getByRole('textbox', { name: 'Message Alpha files', exact: true })
        .fill('Store alpha attachment');
      await page.getByRole('button', { name: 'Send message', exact: true }).click();
      await expect(page.locator('a.attachment').filter({ hasText: 'alpha.txt' })).toBeVisible();
      await nav(page, 'Library');
      await expect(page.getByRole('link', { name: 'beta.txt', exact: true })).toBeVisible();
      const sidebar = page.getByRole('navigation', { name: 'Library sections', exact: true });
      await sidebar.getByRole('textbox', { name: 'Search library', exact: true }).fill('alpha');
      await expect(page.getByRole('link', { name: 'beta.txt', exact: true })).toHaveCount(0);
      await expect(page.getByRole('textbox', { name: 'Search files', exact: true })).toHaveValue(
        'alpha',
      );
      await page.getByRole('textbox', { name: 'Search files', exact: true }).fill('no match');
      await expect(
        page.getByRole('heading', { name: 'No matching files', exact: true }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Clear file filters', exact: true }).click();
      await expect(page.locator('.library-file')).toHaveCount(2);
      const alphaRow = () =>
        page
          .locator('.library-file')
          .filter({ has: page.getByRole('link', { name: 'alpha.txt', exact: true }) });
      await expect(alphaRow()).toContainText('Uploaded by you');
      await alphaRow().getByRole('textbox').fill('Research');
      await page.getByRole('button', { name: 'Refresh files', exact: true }).click();
      await expect(page.locator('.file-library')).toHaveAttribute('aria-busy', 'false');
      await expect(alphaRow().getByRole('textbox')).toHaveValue('Research');
      let failMove = true,
        failLoad = false;
      await page.route('**/api/command', async (route) => {
        const name = route.request().postDataJSON()?.command;
        if ((name === 'library.folder' && failMove) || (name === 'library.list' && failLoad))
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Local library interruption' }),
          });
        else await route.continue();
      });
      await page.getByRole('button', { name: 'Save folder for alpha.txt', exact: true }).click();
      await expect(alphaRow().getByRole('alert')).toContainText('Local library interruption');
      await expect(alphaRow().getByRole('textbox')).toHaveValue('Research');
      expect(
        (await api('library.list')).find((row: { name: string }) => row.name === 'alpha.txt')
          .folder,
      ).toBe('');
      await page.screenshot({ path: testInfo.outputPath('move-error.png') });
      failMove = false;
      await page.getByRole('button', { name: 'Save folder for alpha.txt', exact: true }).click();
      await expect(alphaRow().getByRole('alert')).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: 'Save folder for alpha.txt', exact: true }),
      ).toBeDisabled();
      expect(
        (await api('library.list')).find((row: { name: string }) => row.name === 'alpha.txt')
          .folder,
      ).toBe('Research');
      const download = page.waitForEvent('download');
      await page.getByRole('link', { name: 'alpha.txt', exact: true }).click();
      const file = await download;
      expect(readFileSync((await file.path())!, 'utf8')).toBe('alpha attachment');
      await page.getByRole('button', { name: 'Grid view', exact: true }).click();
      await expect(page.locator('.library-file-results')).toHaveClass(/library-file-grid/);
      await page.getByRole('combobox', { name: 'Sort files', exact: true }).focus();
      await page.keyboard.press('End');
      await page.keyboard.press('Enter');
      await expect(page.locator('.library-file').first()).toContainText('alpha.txt');
      await sidebar.getByRole('button', { name: 'Alpha files', exact: true }).click();
      await expect(page.locator('.library-file')).toHaveCount(1);
      await sidebar.getByRole('button', { name: 'Recent', exact: true }).click();
      await expect(page.getByRole('combobox', { name: 'Library agent', exact: true })).toHaveValue(
        '',
      );
      await expect(page.locator('.library-file')).toHaveCount(2);
      await sidebar.getByRole('button', { name: 'Not in a folder', exact: true }).click();
      await expect(page.locator('.library-file')).toHaveCount(1);
      await expect(page.locator('.library-file')).toContainText('beta.txt');
      await sidebar.getByRole('button', { name: 'All files', exact: true }).click();
      await expect(page.locator('.library-file')).toHaveCount(2);
      await page
        .getByRole('textbox', { name: 'Library folder filter', exact: true })
        .fill('Research');
      await page
        .getByRole('combobox', { name: 'Library agent', exact: true })
        .selectOption(alpha.id);
      await page.getByRole('textbox', { name: 'Search files', exact: true }).fill('alpha');
      await page.reload();
      await nav(page, 'Library');
      await expect(page.getByRole('textbox', { name: 'Search files', exact: true })).toHaveValue(
        'alpha',
      );
      await expect(page.getByRole('combobox', { name: 'Library agent', exact: true })).toHaveValue(
        alpha.id,
      );
      await expect(
        page.getByRole('textbox', { name: 'Library folder filter', exact: true }),
      ).toHaveValue('Research');
      await expect(page.getByRole('button', { name: 'Grid view', exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(page.locator('.library-file')).toHaveCount(1);
      await page
        .getByRole('navigation', { name: 'Pages', exact: true })
        .getByRole('button', { name: 'Library', exact: true })
        .hover();
      await expect(page.locator('.rail-button.selected .rail-tooltip')).toBeHidden();
      expect((await auditPage(page)).findings).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath('filtered-grid.png') });
      await page.getByRole('button', { name: 'Clear file filters', exact: true }).click();
      await expect(page.locator('.library-file')).toHaveCount(2);
      failLoad = true;
      await page.getByRole('button', { name: 'Refresh files', exact: true }).click();
      await expect(page.locator('.file-library').getByRole('alert')).toContainText(
        'Local library interruption',
      );
      await expect(page.locator('.library-file')).toHaveCount(2);
      failLoad = false;
      await page.getByRole('button', { name: 'Refresh files', exact: true }).click();
      await expect(page.locator('.file-library').getByRole('alert')).toHaveCount(0);
      await alphaRow().getByRole('textbox').fill('Keep this unsaved folder');
      await api('message.send', {
        agentId: beta.id,
        text: 'Add a live attachment',
        clientMessageId: 'live-file',
        attachments: [{ name: 'live.txt', size: 3, content: 'data:text/plain;base64,YWJj' }],
      });
      await expect(page.locator('.library-file')).toHaveCount(3);
      await expect(alphaRow().getByRole('textbox')).toHaveValue('Keep this unsaved folder');
      await page
        .getByRole('button', { name: 'Discard folder change for alpha.txt', exact: true })
        .click();
      await expect(alphaRow().getByRole('textbox')).toHaveValue('Research');
      let release = () => {},
        announce = () => {};
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const started = new Promise<void>((resolve) => {
        announce = resolve;
      });
      const hold = async (route: Route) => {
        const body = route.request().postDataJSON();
        if (body?.command === 'library.list' && body.input.agentId === alpha.id) {
          announce();
          await gate;
          await route.continue();
        } else await route.fallback();
      };
      await page.route('**/api/command', hold);
      try {
        const pending = page.waitForResponse(
          (response) =>
            response.url().endsWith('/api/command') &&
            response.request().postDataJSON()?.command === 'library.list' &&
            response.request().postDataJSON()?.input.agentId === alpha.id,
        );
        await page
          .getByRole('combobox', { name: 'Library agent', exact: true })
          .selectOption(alpha.id);
        await started;
        await page
          .getByRole('combobox', { name: 'Library agent', exact: true })
          .selectOption(beta.id);
        await expect(page.locator('.library-file')).toHaveCount(2);
        await expect(page.getByRole('link', { name: 'beta.txt', exact: true })).toBeVisible();
        release();
        await (await pending).finished();
        await page.evaluate(
          () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
        );
        await expect(page.locator('.library-file')).toHaveCount(2);
        await expect(page.getByRole('link', { name: 'alpha.txt', exact: true })).toHaveCount(0);
      } finally {
        release();
        await page.unroute('**/api/command', hold);
      }
      await page.getByRole('combobox', { name: 'Library agent', exact: true }).selectOption('');
      await expect(page.locator('.library-file')).toHaveCount(3);
      await page.screenshot({ path: testInfo.outputPath('library.png') });
      await nav(page, 'Dashboard');
      await expect(
        page.getByRole('heading', { name: 'Nothing on the Dashboard yet', exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText('Widget creation is Coming soon. No agent widget tool is available yet.', {
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.locator('.dashboard-page').getByRole('button', { name: 'Coming soon', exact: true }),
      ).toBeDisabled();
      expect((await auditPage(page)).findings).toEqual([]);
      expect(errors).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath('dashboard-empty.png') });
    } finally {
      await context.close();
      host.close();
    }
  });
