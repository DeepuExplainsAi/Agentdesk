import { test, expect } from '@playwright/test';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';

for (const width of [1440, 1024, 390])
  test(`pending question tabs span settings and empty-composer ArrowUp cycles options at ${width}`, async ({
    browser,
  }, testInfo) => {
    const host = await auditServer('phase-question-tabs');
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
      const first = await api('agent.create', { name: 'Planning teammate' });
      const second = await api('agent.create', { name: 'Review teammate' });
      const page = await context.newPage();
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      const tabs = page.locator('.pending-question-tabs');
      await expect(tabs.getByRole('button')).toHaveCount(2);
      await page
        .locator('.page-rail')
        .getByRole('button', { name: 'Settings', exact: true })
        .click();
      await expect(page.locator('.settings-page')).toBeVisible();
      await expect(tabs.getByRole('button')).toHaveCount(2);
      await page.screenshot({
        path: testInfo.outputPath(`questions-over-settings-${width}.png`),
        fullPage: true,
      });
      await tabs.getByRole('button').filter({ hasText: 'Planning teammate' }).click();
      await expect(page.locator('.settings-page')).toHaveCount(0);
      const composer = page.getByRole('textbox', {
        name: 'Message Planning teammate',
        exact: true,
      });
      const options = page.locator('.question-card input[type=radio]');
      await composer.fill('nonempty draft');
      await composer.press('ArrowUp');
      await expect(page.locator('.question-card input[type=radio]:checked')).toHaveCount(0);
      await expect(composer).toHaveValue('nonempty draft');
      await composer.fill('');
      await composer.press('ArrowUp');
      await expect(options.nth(0)).toBeChecked();
      await composer.press('ArrowUp');
      await expect(options.nth(1)).toBeChecked();
      await composer.press('ArrowUp');
      await expect(options.nth(2)).toBeChecked();
      await composer.press('ArrowUp');
      await expect(options.nth(0)).toBeChecked();
      await page
        .locator('.question-card')
        .getByRole('button', { name: 'Done', exact: true })
        .click();
      await expect(tabs.getByRole('button')).toHaveCount(1);
      await tabs.getByRole('button').click();
      await page
        .locator('.question-card')
        .getByRole('button', { name: 'Skip', exact: true })
        .click();
      await expect(tabs).toHaveCount(0);
      const state = await api('workspace.snapshot');
      expect(state.questions.find((q: { agentId: string }) => q.agentId === first.id).status).toBe(
        'answered',
      );
      expect(state.questions.find((q: { agentId: string }) => q.agentId === second.id).status).toBe(
        'skipped',
      );
    } finally {
      host.close();
      await context.close();
    }
  });
