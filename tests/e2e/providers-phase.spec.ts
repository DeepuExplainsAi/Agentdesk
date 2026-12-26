import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { fixtureLogin } from '../../scripts/audit/auth';
import { auditServer } from '../../scripts/audit/server';
import { nav } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';

for (const width of [1440, 1024, 390])
  test(`provider defaults, persisted custom configuration and recoverable operations at ${width}`, async ({
    browser,
  }, testInfo) => {
    const fixture = createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (req.url !== '/v1/models') {
        res.statusCode = 404;
        res.end('{}');
        return;
      }
      res.end(
        JSON.stringify({
          data: [{ id: 'fixture-alpha' }, { id: 'fixture-beta' }, { id: 'discovered-extra' }],
        }),
      );
    });
    await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
    const host = await auditServer('providers-phase', { AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1' });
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
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      await nav(page, 'Providers');
      await expect(
        page.locator('.provider-list-row').filter({ hasText: 'Coming soon' }).first(),
      ).toBeDisabled();
      await page.getByRole('button', { name: /Add custom provider/ }).click();
      const dialog = page.locator('.modal');
      await dialog
        .getByRole('textbox', { name: 'Display name', exact: true })
        .fill('Local fixture endpoint');
      await dialog
        .getByRole('textbox', { name: 'Base URL', exact: true })
        .fill(`http://127.0.0.1:${(fixture.address() as { port: number }).port}/v1`);
      await dialog
        .getByRole('textbox', { name: 'Model IDs', exact: true })
        .fill('fixture-alpha, fixture-beta');
      let rejectSave = true;
      await page.route('**/api/command', async (route) => {
        if (rejectSave && route.request().postDataJSON().command === 'provider.save') {
          rejectSave = false;
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Fixture save interrupted' }),
          });
        } else await route.continue();
      });
      await dialog.getByRole('button', { name: 'Save provider', exact: true }).click();
      await expect(dialog.getByRole('alert')).toHaveText('Fixture save interrupted');
      await expect(dialog.getByRole('textbox', { name: 'Display name', exact: true })).toHaveValue(
        'Local fixture endpoint',
      );
      await dialog.getByRole('button', { name: 'Save provider', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      const state = await api('workspace.snapshot');
      const p = state.providers.find((p: { name: string }) => p.name === 'Local fixture endpoint');
      expect(p).toBeTruthy();
      const defaults = page.locator('.provider-default-form');
      await defaults
        .getByRole('combobox', { name: 'Default provider', exact: true })
        .selectOption(p.id);
      await defaults
        .getByRole('combobox', { name: 'Default model', exact: true })
        .selectOption('fixture-beta');
      await defaults.getByRole('button', { name: 'Save provider', exact: true }).click();
      await expect
        .poll(async () => (await api('workspace.snapshot')).settings.defaultModel)
        .toBe('fixture-beta');
      await page.reload();
      await nav(page, 'Providers');
      await expect(
        defaults.getByRole('combobox', { name: 'Default provider', exact: true }),
      ).toHaveValue(p.id);
      await expect(
        defaults.getByRole('combobox', { name: 'Default model', exact: true }),
      ).toHaveValue('fixture-beta');
      const a = await api('agent.create', { name: 'Default fixture teammate' });
      expect([a.provider, a.model]).toEqual([p.id, 'fixture-beta']);
      await page
        .locator('.provider-list-row')
        .filter({ hasText: 'Local fixture endpoint' })
        .click();
      const toggle = page.getByRole('switch', { name: 'Enabled', exact: true });
      await toggle.click();
      await expect(page.getByRole('alert')).toContainText('assigned');
      await expect(toggle).toBeChecked();
      // Discovery must not be discarded by an unrelated snapshot failure.
      let failProbeRefresh = true;
      await page.route('**/api/command', async (route) => {
        if (failProbeRefresh && route.request().postDataJSON().command === 'workspace.snapshot')
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Fixture probe refresh interrupted' }),
          });
        else await route.continue();
      });
      await page.getByRole('button', { name: 'Check', exact: true }).click();
      await expect(page.locator('.provider-model-row')).toHaveCount(3);
      failProbeRefresh = false;
      await page.getByRole('textbox', { name: 'Search models', exact: true }).fill('no match');
      await expect(
        page.getByRole('status').filter({ hasText: 'No matching models' }),
      ).toBeVisible();
      await page.getByRole('textbox', { name: 'Search models', exact: true }).fill('beta');
      await expect(page.locator('.provider-model-row')).toHaveCount(1);
      await page.screenshot({
        path: testInfo.outputPath(`provider-detail-${width}.png`),
        fullPage: true,
      });
      expect((await auditPage(page)).findings, 'provider detail geometry').toEqual([]);
      await page.getByRole('button', { name: 'Edit', exact: true }).click();
      let release: () => void = () => {};
      let intercepted = false;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route('**/api/command', async (route) => {
        if (route.request().postDataJSON().command === 'provider.save') {
          intercepted = true;
          await held;
        }
        await route.continue();
      });
      await dialog.getByRole('button', { name: 'Save provider', exact: true }).click();
      await expect.poll(() => intercepted).toBe(true);
      try {
        await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled();
        await expect(
          dialog.getByRole('textbox', { name: 'Display name', exact: true }),
        ).toBeDisabled();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeVisible();
      } finally {
        release();
      }
      await expect(dialog).toHaveCount(0);
      expect(errors).toEqual([]);
    } finally {
      host.close();
      await context.close();
      await new Promise<void>((resolve, reject) =>
        fixture.close((e) => (e ? reject(e) : resolve())),
      );
    }
  });

test('a committed provider save retries only snapshot refresh, never repeats provider creation', async ({
  browser,
}) => {
  const host = await auditServer('provider-refresh-recovery');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    await fixtureLogin(context.request, host.base);
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await nav(page, 'Providers');
    await page.getByRole('button', { name: /Add custom provider/ }).click();
    const dialog = page.locator('.modal');
    await dialog
      .getByRole('textbox', { name: 'Display name', exact: true })
      .fill('Refresh recovery endpoint');
    await dialog
      .getByRole('textbox', { name: 'Base URL', exact: true })
      .fill('http://127.0.0.1:1/v1');
    await dialog.getByRole('textbox', { name: 'Model IDs', exact: true }).fill('fixture-model');
    let saves = 0,
      blockRefresh = true;
    await page.route('**/api/command', async (route) => {
      const name = route.request().postDataJSON().command;
      if (name === 'provider.save') saves++;
      if (name === 'workspace.snapshot' && saves && blockRefresh)
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Fixture refresh interrupted' }),
        });
      else await route.continue();
    });
    await dialog.getByRole('button', { name: 'Save provider', exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Fixture refresh interrupted');
    await expect(dialog.getByRole('button', { name: 'Save provider', exact: true })).toBeDisabled();
    await expect(dialog.getByRole('textbox', { name: 'Display name', exact: true })).toBeDisabled();
    blockRefresh = false;
    await dialog.getByRole('button', { name: 'Refresh', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(saves).toBe(1);
    await expect(
      page.locator('.provider-list-row').filter({ hasText: 'Refresh recovery endpoint' }),
    ).toHaveCount(1);
  } finally {
    host.close();
    await context.close();
  }
});

test('workspace agent-default editor displays the persisted non-first model', async ({
  browser,
}) => {
  const host = await auditServer('defaults-model-selection');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const session = await fixtureLogin(context.request, host.base);
    const api = async (command: string, input: unknown) => {
      const r = await context.request.post(host.base + '/api/command', {
        headers: { 'X-CSRF-Token': session.csrf },
        data: { command, input },
      });
      expect(r.ok()).toBe(true);
      return (await r.json()).result;
    };
    const provider = await api('provider.save', {
      name: 'Model selection fixture',
      baseUrl: 'http://127.0.0.1:1/v1',
      models: ['alpha', 'beta'],
    });
    await api('settings.update', { defaultProvider: provider.id, defaultModel: 'beta' });
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page
      .locator('.page-rail')
      .getByRole('button', { name: 'Workspace settings', exact: true })
      .click();
    await page.getByRole('button', { name: 'Server settings', exact: true }).click();
    const settings = page.locator('.settings-page');
    await settings
      .getByRole('textbox', { name: 'Search settings', exact: true })
      .fill('Agent defaults');
    await settings.getByRole('button', { name: 'Agent defaults', exact: true }).click();
    await expect(
      settings.getByRole('combobox', { name: 'Default model', exact: true }),
    ).toHaveValue('beta');
  } finally {
    host.close();
    await context.close();
  }
});
