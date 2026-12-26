import { test, expect } from '@playwright/test';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { auditPage } from '../../scripts/audit/geometry';

for (const width of [1440, 1024, 390])
  test(`workspace import previews, cancels, retries and applies without mutation replay at ${width}`, async ({
    browser,
  }, info) => {
    const source = await auditServer('import-source'),
      host = await auditServer('import-destination');
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      extraHTTPHeaders: { Origin: host.base },
    });
    try {
      const sourceContext = await browser.newContext({ extraHTTPHeaders: { Origin: source.base } });
      let backup: unknown;
      try {
        const session = await fixtureLogin(sourceContext.request, source.base);
        const api = async (command: string, input: unknown = {}) => {
          const r = await sourceContext.request.post(source.base + '/api/command', {
            headers: { 'X-CSRF-Token': session.csrf },
            data: { command, input },
          });
          expect(r.ok(), await r.text()).toBe(true);
          return (await r.json()).result;
        };
        await api('agent.create', { name: 'Imported teammate' });
        await api('settings.update', {
          responseStyle: 'final',
          sharedInstructions: 'Review imported preferences',
        });
        backup = await api('workspace.backup');
      } finally {
        await sourceContext.close();
      }
      const session = await fixtureLogin(context.request, host.base);
      const snapshot = async () => {
        const r = await context.request.post(host.base + '/api/command', {
          headers: { 'X-CSRF-Token': session.csrf },
          data: { command: 'workspace.snapshot', input: {} },
        });
        return (await r.json()).result;
      };
      const page = await context.newPage();
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      await page
        .locator('.page-rail')
        .getByRole('button', { name: 'Workspace settings', exact: true })
        .click();
      await page.getByRole('button', { name: 'Server settings', exact: true }).click();
      const settings = page.locator('.settings-page');
      await settings.getByRole('textbox', { name: 'Search settings', exact: true }).fill('Import');
      await settings.getByRole('button', { name: 'Import', exact: true }).click();
      const upload = settings.locator('input[type=file]');
      await upload.setInputFiles({
        name: 'invalid.json',
        mimeType: 'application/json',
        buffer: Buffer.from('{}'),
      });
      await expect(settings.getByRole('alert')).toBeVisible();
      expect((await snapshot()).agents).toHaveLength(0);
      const choose = () =>
        upload.setInputFiles({
          name: 'workspace.json',
          mimeType: 'application/json',
          buffer: Buffer.from(JSON.stringify(backup)),
        });
      await choose();
      const preview = settings.getByRole('region', { name: 'Review import', exact: true });
      await expect(preview).toBeVisible();
      await expect(preview.getByText('agents: Imported teammate', { exact: false })).toBeVisible();
      expect((await snapshot()).agents).toHaveLength(0);
      await expect(preview).toContainText('Review imported preferences');
      await expect(preview).toContainText('responseStyle');
      expect((await auditPage(page)).findings).toEqual([]);
      await page.screenshot({
        path: info.outputPath(`import-preview-${width}.png`),
        fullPage: true,
      });
      await preview.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(preview).toHaveCount(0);
      expect((await snapshot()).agents).toHaveLength(0);
      await choose();
      let applied = 0,
        failSnapshot = true;
      await page.route('**/api/command', async (route) => {
        const command = route.request().postDataJSON().command;
        if (command === 'workspace.restore') applied++;
        if (command === 'workspace.snapshot' && applied && failSnapshot) {
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Fixture refresh unavailable' }),
          });
          return;
        }
        await route.continue();
      });
      const apply = preview.getByRole('button', { name: 'Apply reviewed import', exact: true });
      await apply.focus();
      await apply.press('Enter');
      await expect(settings.getByRole('alert')).toContainText('Fixture refresh unavailable');
      expect(applied).toBe(1);
      await expect(preview).toHaveCount(0);
      failSnapshot = false;
      await settings
        .getByRole('button', { name: 'Refresh imported workspace', exact: true })
        .click();
      await expect(settings.getByRole('alert')).toHaveCount(0);
      expect(applied).toBe(1);
      expect((await snapshot()).agents.map((a: { name: string }) => a.name)).toEqual([
        'Imported teammate',
      ]);
      await page.reload();
      await expect(
        page.locator('.pending-question-tabs').getByRole('button', { name: /Imported teammate/ }),
      ).toHaveCount(1);
    } finally {
      host.close();
      source.close();
      await context.close();
    }
  });
