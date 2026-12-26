import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { nav } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';

test('named key accounts refuse bad keys, discover per-key models and persist agent/context choices', async ({
  browser,
}, info) => {
  const fixture = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.headers.authorization === 'Bearer refused') {
      res.writeHead(401);
      res.end('{}');
      return;
    }
    res.end(
      JSON.stringify({
        data: [{ id: req.headers.authorization === 'Bearer first-key' ? 'one' : 'two' }],
      }),
    );
  });
  await new Promise<void>((r) => fixture.listen(0, '127.0.0.1', r));
  const host = await auditServer('named-accounts', { AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1' });
  const context = await browser.newContext({
    extraHTTPHeaders: { Origin: host.base },
    viewport: { width: 1024, height: 900 },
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
    const provider = await api('provider.save', {
      name: 'Key endpoint',
      baseUrl: `http://127.0.0.1:${(fixture.address() as any).port}/v1`,
      models: ['normal'],
    });
    const agent = await api('agent.create', {
      name: 'Account owner',
      provider: provider.id,
      model: 'normal',
    });
    const page = await context.newPage(),
      errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await nav(page, 'Providers');
    const open = async () => {
      await page.locator('.provider-list-row').filter({ hasText: 'Key endpoint' }).click();
    };
    await open();
    const key = page.getByLabel('New account API key', { exact: true });
    await key.fill('refused');
    await page.getByRole('button', { name: 'Add account with an API key', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Nothing saved');
    expect((await api('provider.preferences', { id: provider.id })).accounts).toHaveLength(0);
    let saved = false,
      failRefresh = true,
      additions = 0;
    await page.route('**/api/command', async (route) => {
      const body = route.request().postDataJSON();
      if (body.command === 'provider.accountAdd') {
        saved = true;
        additions++;
      }
      if (saved && failRefresh && body.command === 'workspace.snapshot') {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Fixture snapshot unavailable' }),
        });
        return;
      }
      await route.continue();
    });
    await key.fill('first-key');
    await page.getByRole('button', { name: 'Add account with an API key', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Saved');
    await expect(key).toHaveValue('');
    await expect(page.getByText('API key account 1', { exact: true })).toBeVisible();
    failRefresh = false;
    await page.getByRole('button', { name: 'Refresh saved preferences', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(additions).toBe(1);
    expect((await api('provider.preferences', { id: provider.id })).accounts).toHaveLength(1);
    await key.fill('second-key');
    await page.getByRole('button', { name: 'Add account with an API key', exact: true }).click();
    await expect(page.getByText('API key account 2', { exact: true })).toBeVisible();
    const account = (await api('provider.preferences', { id: provider.id })).accounts[1];
    await page
      .getByRole('combobox', { name: 'Account owner — account and model', exact: true })
      .selectOption(JSON.stringify([account.id, 'two']));
    await page.getByRole('button', { name: 'Save agent account', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await api('workspace.snapshot')).agents.find((a: any) => a.id === agent.id).model,
      )
      .toBe('two');
    await page.getByLabel('Retained context size (tokens)', { exact: true }).fill('240000');
    await page.getByRole('button', { name: 'Save context size', exact: true }).click();
    await expect
      .poll(async () => (await api('provider.preferences', { id: provider.id })).context.tokens)
      .toBe(240000);
    await page.getByRole('combobox', { name: 'Context policy', exact: true }).selectOption('model');
    await expect(page.getByLabel('Retained context size (tokens)', { exact: true })).toBeDisabled();
    await page.reload();
    await nav(page, 'Providers');
    await open();
    await expect(page.getByLabel('Retained context size (tokens)', { exact: true })).toHaveValue(
      '240000',
    );
    await expect(page.getByRole('combobox', { name: 'Context policy', exact: true })).toHaveValue(
      'model',
    );
    expect((await auditPage(page)).findings).toEqual([]);
    expect(errors).toEqual([]);
    await page.screenshot({ path: info.outputPath('accounts-context.png') });
    await page.getByRole('button', { name: 'Switch to Account owner', exact: true }).click();
    await expect(page.locator('.composer-area')).toContainText('provider policy can override');
    await expect(page.locator('.composer-area')).not.toContainText('extractive compaction at 75%');
  } finally {
    host.close();
    await context.close();
    fixture.closeAllConnections();
    await new Promise<void>((r) => fixture.close(() => r()));
  }
});

test('dock/island preferences, promos and the update route survive real user interaction and reload', async ({
  browser,
}, info) => {
  const host = await auditServer('surface-preferences');
  const context = await browser.newContext({
    extraHTTPHeaders: { Origin: host.base },
    viewport: { width: 1024, height: 900 },
  });
  try {
    await fixtureLogin(context.request, host.base);
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.getByRole('button', { name: 'Dismiss Phone app', exact: true }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Dismiss Phone app', exact: true })).toHaveCount(
      0,
    );
    await page.locator('.page-rail').getByRole('button', { name: 'Settings', exact: true }).click();
    const search = page.getByRole('textbox', { name: 'Search settings', exact: true });
    await search.fill('Agent dock');
    await page.getByRole('button', { name: 'Agent dock', exact: true }).click();
    await page.getByLabel('Show surface', { exact: true }).uncheck();
    await page.getByRole('button', { name: 'Save surface preferences', exact: true }).click();
    await expect(page.locator('.agent-dock')).toBeHidden();
    await page.reload();
    await expect(page.locator('.agent-dock')).toBeHidden();
    await page.locator('.page-rail').getByRole('button', { name: 'Settings', exact: true }).click();
    await search.fill('Dynamic Island');
    await page.getByRole('button', { name: 'Dynamic Island', exact: true }).click();
    const opacity = page.getByRole('slider', { name: /^Opacity:/ });
    await opacity.focus();
    await opacity.press('Home');
    for (let i = 0; i < 6; i++) await opacity.press('ArrowRight');
    await page.getByRole('button', { name: 'Save surface preferences', exact: true }).click();
    await expect(page.getByLabel('Companion surface preview', { exact: true })).toHaveCSS(
      'opacity',
      '0.5',
    );
    expect((await auditPage(page)).findings).toEqual([]);
    await page.screenshot({ path: info.outputPath('island-preview.png') });
    await search.fill('App behavior');
    await page.getByRole('button', { name: 'App behavior', exact: true }).click();
    await expect(page.getByLabel('Companion surface preview', { exact: true })).toHaveCount(0);
    await search.fill('Agent dock');
    await page.getByRole('button', { name: 'Agent dock', exact: true }).click();
    await expect(page.getByLabel('Show surface', { exact: true })).not.toBeChecked();
    await search.fill('Dynamic Island');
    await page.getByRole('button', { name: 'Dynamic Island', exact: true }).click();
    await expect(page.getByLabel('Companion surface preview', { exact: true })).toHaveCSS(
      'opacity',
      '0.5',
    );
    await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
    await page.locator('.update-strip button').click();
    await expect(page.getByRole('heading', { name: 'Changelog', exact: true })).toBeVisible();
    await expect(page.getByText('Current version:', { exact: false })).toContainText('0.1.0');
  } finally {
    host.close();
    await context.close();
  }
});
