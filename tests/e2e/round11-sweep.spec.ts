import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, states, nav } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';
import { mailFixture } from '../fixtures/mail-server';
const sizes = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];
const palette = {
  format: 'agentdesk-palette',
  version: 1,
  name: 'Readable original test',
  background: '#101010',
  foreground: '#eeeeee',
  accent: '#aaaaaa',
};
test('palette import/export/reset and persisted notification overrides/sound choices work with keyboard and geometry at three widths', async ({
  browser,
}) => {
  test.setTimeout(180000);
  const host = await auditServer('round11-settings');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, true);
    const a = data.state.agents[0];
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    for (const size of sizes) {
      await page.setViewportSize(size);
      await page.goto(host.base);
      await page.locator('.page-rail').waitFor();
      await states
        .find((s) => s.id === 'appearance-controls')!
        .open({ page, base: host.base, ...data });
      const file = page.getByLabel('Import palette file', { exact: true });
      await file.setInputFiles({
        name: 'readable.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(palette)),
      });
      await expect(page.getByText(palette.name, { exact: true })).toBeVisible();
      expect(
        await page.evaluate(() =>
          document.documentElement.style.getPropertyValue('--surface-canvas'),
        ),
      ).toBe(palette.background);
      expect(
        await page
          .locator('.app')
          .evaluate((e) => (e as HTMLElement).style.getPropertyValue('--accent')),
      ).toBe(palette.accent);
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Export palette file', exact: true }).click();
      expect((await download).suggestedFilename()).toBe('workspace-palette.json');
      await page.reload();
      await page.locator('.page-rail').waitFor();
      expect(
        await page.evaluate(
          () => JSON.parse(localStorage.getItem('agentdesk:appearance')!).palette.name,
        ),
      ).toBe(palette.name);
      await states
        .find((s) => s.id === 'appearance-controls')!
        .open({ page, base: host.base, ...data });
      await file.setInputFiles({
        name: 'unsafe.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({ ...palette, accent: 'url(https://example.test)' })),
      });
      await expect(page.getByText(/^Palette refused:/)).toBeVisible();
      expect(
        await page.evaluate(
          () => JSON.parse(localStorage.getItem('agentdesk:appearance')!).palette.name,
        ),
      ).toBe(palette.name);
      await page.getByRole('button', { name: 'Reset custom palette', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Reset custom palette', exact: true }),
      ).toHaveCount(0);
      await page
        .getByRole('navigation', { name: 'Settings sections' })
        .getByRole('button', { name: 'Notifications', exact: true })
        .click();
      const override = page.getByRole('combobox', {
        name: 'Notifications for ' + a.name,
        exact: true,
      });
      await override.selectOption('needs-me');
      await expect
        .poll(
          async () =>
            (await data.api('workspace.snapshot')).agents.find((x: any) => x.id === a.id)
              .notificationLevel,
        )
        .toBe('needs-me');
      await page
        .getByRole('combobox', { name: 'Browser task sound', exact: true })
        .selectOption('soft');
      await page
        .getByRole('combobox', { name: 'Browser action sound', exact: true })
        .selectOption('off');
      await expect
        .poll(async () => (await data.api('workspace.snapshot')).settings.taskSound)
        .toBe('soft');
      await expect(
        page.getByRole('button', { name: 'Open system settings', exact: true }),
      ).toBeDisabled();
      await page.evaluate(() => {
        (window as any).__nativeTest = [];
        (window as any).agentdeskDesktop = {
          notify: async (...args: string[]) => {
            (window as any).__nativeTest.push(args);
          },
        };
      });
      await page.getByRole('button', { name: 'Send test', exact: true }).click();
      expect(await page.evaluate(() => (window as any).__nativeTest)).toEqual([
        ['AgentDesk', 'Notifications are working.'],
      ]);
      await page.evaluate(() => {
        delete (window as any).agentdeskDesktop;
      });
      await override.focus();
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BODY');
      expect((await auditPage(page)).findings, String(size.width)).toEqual([]);
      expect(
        (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
        String(size.width),
      ).toEqual([]);
    }
    expect(errors).toEqual([]);
  } finally {
    host.close();
    await context.close();
  }
});
test('local mail rules and tags persist across actual mailbox sync, filter the page and remain usable at all three widths', async ({
  browser,
}) => {
  test.setTimeout(150000);
  const host = await auditServer('round11-mail', { AGENTDESK_ALLOW_LOCAL_MAIL: '1' });
  const mail = await mailFixture();
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, true);
    await data.api('mail.configure', {
      host: '127.0.0.1',
      imapPort: mail.imapPort,
      smtpPort: mail.smtpPort,
      user: 'fixture',
      password: 'fixture-only',
      tls: false,
    });
    await data.api('mail.sync');
    const fixtureMessageId = (await data.api('depth.list')).mailMessages[0].id;
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    for (const size of sizes) {
      await data.api('mail.tags', { id: fixtureMessageId, tags: [] });
      await data.api('mail.read', { id: fixtureMessageId, read: false });
      await page.setViewportSize(size);
      await page.goto(host.base);
      await page.locator('.page-rail').waitFor();
      await nav(page, 'Email');
      const tag = 'Review-' + size.width;
      await page.getByLabel('Contains text', { exact: true }).fill('Fixture');
      await page.getByLabel('Tag name', { exact: true }).fill(tag);
      await page.getByRole('button', { name: 'Save local rule', exact: true }).click();
      await expect(page.getByText('subject: Fixture → ' + tag, { exact: true })).toBeVisible();
      let releaseRead!: () => void;
      const readGate = new Promise<void>((resolve) => {
        releaseRead = resolve;
      });
      let holdRead = true;
      await page.route('**/api/command', async (route) => {
        if (route.request().postDataJSON()?.command !== 'mail.read' || !holdRead)
          return route.continue();
        holdRead = false;
        const response = await route.fetch();
        await readGate;
        await route.fulfill({ response });
      });
      const readDone = page.waitForResponse((response) => {
        try {
          return response.request().postDataJSON()?.command === 'mail.read';
        } catch {
          return false;
        }
      });
      try {
        await page
          .getByRole('button', { name: /^Fixture message/ })
          .first()
          .click();
        await page.getByLabel('Manual tags, comma separated', { exact: true }).fill('Keep');
      } finally {
        releaseRead();
      }
      await readDone;
      await expect(
        page.getByRole('button', { name: 'Mark unread locally', exact: true }),
      ).toBeVisible();
      await expect(page.getByLabel('Manual tags, comma separated', { exact: true })).toHaveValue(
        'Keep',
      );
      await page.getByRole('button', { name: 'Save manual tags', exact: true }).click();
      await expect
        .poll(async () =>
          (await data.api('depth.list')).mailLabels.some(
            (row: any) => row.id === fixtureMessageId && row.tags.includes('Keep'),
          ),
        )
        .toBe(true);
      await data.api('mail.sync');
      await page.reload();
      await page.locator('.page-rail').waitFor();
      await nav(page, 'Email');
      await page.getByLabel('Filter by exact tag', { exact: true }).fill('Keep');
      await expect(page.getByRole('button', { name: /^Fixture message/ }).first()).toBeVisible();
      await page
        .getByRole('button', { name: /^Fixture message/ })
        .first()
        .click();
      await expect(page.getByLabel('Manual tags, comma separated', { exact: true })).toHaveValue(
        /Keep/,
      );
      expect(
        await page
          .locator('.mail-workspace')
          .evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length),
      ).toBe(size.width > 760 ? 3 : 1);
      expect((await auditPage(page)).findings, String(size.width)).toEqual([]);
      expect(
        (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
        String(size.width),
      ).toEqual([]);
      const rule = (await data.api('depth.list')).mailRules.find((r: any) => r.tag === tag);
      await data.api('mail.ruledelete', { id: rule.id });
    }
  } finally {
    await context.close();
    await mail.close();
    host.close();
  }
});
test('companion panel renders real persisted chat/tasks without HTML execution and revokes its real bearer at all widths (browser API prompt shim only)', async ({
  browser,
}) => {
  test.setTimeout(150000);
  const host = await auditServer('round11-companion', { AGENTDESK_DEMO_DELAY_MS: '0' });
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, true);
    const page = await context.newPage();
    await page.exposeBinding('__companionHTTP', async (_, url: string, init: any) => {
      if (!url.startsWith(host.base + '/extension-api/')) throw Error('Fixture origin refused');
      const response = await context.request.post(url, {
        headers: { ...init.headers, Origin: 'chrome-extension://' + 'a'.repeat(32) },
        data: init.body,
      });
      return { status: response.status(), data: await response.json() };
    });
    await page.addInitScript(() => {
      const values: Record<string, unknown> = {};
      const store = {
        get: async (keys: string | string[]) =>
          Object.fromEntries((Array.isArray(keys) ? keys : [keys]).map((k) => [k, values[k]])),
        set: async (v: any) => Object.assign(values, v),
        remove: async (keys: string | string[]) => {
          for (const k of Array.isArray(keys) ? keys : [keys]) delete values[k];
        },
      };
      (window as any).chrome = {
        storage: { session: store, local: store },
        permissions: { request: async () => true },
      };
      window.fetch = (async (url: string, init: any) => {
        const r = await (window as any).__companionHTTP(url, {
          headers: init.headers,
          body: init.body,
        });
        return { ok: r.status >= 200 && r.status < 300, json: async () => r.data } as Response;
      }) as any;
    });
    await page.route('**/companion-fixture/**', (route) => {
      const path = new URL(route.request().url()).pathname.replace('/companion-fixture', '');
      const file = path === '/' ? 'panel.html' : path.slice(1);
      if (!['panel.html', 'panel.js', 'locales.js', 'theme.css'].includes(file))
        return route.abort();
      return route.fulfill({
        contentType: file.endsWith('.js')
          ? 'text/javascript'
          : file.endsWith('.css')
            ? 'text/css'
            : 'text/html',
        body: readFileSync('extension/' + file),
      });
    });
    for (const size of sizes) {
      await page.setViewportSize(size);
      await page.goto(host.base + '/companion-fixture/');
      await page.getByLabel('Server URL', { exact: true }).fill(host.base);
      await page
        .getByLabel('One-time owner pairing code', { exact: true })
        .fill((await data.api('extension.code')).code);
      await page.getByRole('button', { name: 'Pair device', exact: true }).click();
      await expect(page.locator('#connection')).toContainText('Connected; last update');
      const text =
        'Companion real task ' +
        size.width +
        ' <img src=x onerror="window.untrustedExecuted=true">';
      await page.getByLabel('Message', { exact: true }).fill(text);
      await page.getByRole('button', { name: 'Send message', exact: true }).click();
      await expect(page.locator('#messages')).toContainText(text);
      await expect(page.locator('#tasks li')).toHaveCount(1);
      expect(await page.evaluate(() => (window as any).untrustedExecuted)).toBeUndefined();
      expect(await page.locator('#messages img').count()).toBe(0);
      for (const language of ['hi', 'es', 'de', 'en']) {
        await page.locator('#language').selectOption(language);
        await expect(page.locator('html')).toHaveAttribute('lang', language);
      }
      expect((await auditPage(page)).findings, String(size.width)).toEqual([]);
      expect(
        (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
        String(size.width),
      ).toEqual([]);
      mkdirSync('artifacts/round11', { recursive: true });
      await page.screenshot({ path: `artifacts/round11/companion-${size.width}.png` });
      await page.getByRole('button', { name: 'Revoke this device', exact: true }).click();
      await expect(page.locator('#connection')).toHaveText('Not connected');
    }
  } finally {
    host.close();
    await context.close();
  }
});

test('reported usage shares are percentages of known cost, not completed counts, at desktop/tablet/phone widths', async ({
  browser,
}) => {
  test.setTimeout(120000);
  const host = await auditServer('round11-usage', { AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1' });
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, true);
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.locator('.page-rail').waitFor();
    await states
      .find((s) => s.id === 'usage-reported-shares')!
      .open({ page, base: host.base, ...data });
    for (const size of sizes) {
      await page.setViewportSize(size);
      await expect(page.locator('.usage-breakdown > div').first()).toContainText('Share');
      await expect(
        page.locator('.usage-breakdown > div').filter({ hasText: 'Reported quarter' }),
      ).toContainText('25%');
      await expect(
        page.locator('.usage-breakdown > div').filter({ hasText: 'Reported remainder' }),
      ).toContainText('75%');
      await expect(page.getByText(/Totals and shares use only these reports/)).toBeVisible();
      expect((await auditPage(page)).findings, String(size.width)).toEqual([]);
      expect(
        (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
        String(size.width),
      ).toEqual([]);
    }
  } finally {
    host.close();
    await context.close();
  }
});

test('workspace export downloads even while an unrelated live snapshot refresh is blocked', async ({
  browser,
}) => {
  test.setTimeout(120000);
  const host = await auditServer('round11-export-refresh');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  let release: (() => void) | undefined;
  try {
    const data = await fixtures(context.request, host.base, true);
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.locator('.page-rail').waitFor();
    await states.find((s) => s.id === 'local-transfer')!.open({ page, base: host.base, ...data });
    let hold = false;
    await page.route('**/api/command', async (route) => {
      if (hold && route.request().postDataJSON()?.command === 'workspace.snapshot') {
        await new Promise<void>((resolve) => {
          release = resolve;
        });
      }
      await route.continue();
    });
    for (const size of sizes) {
      await page.setViewportSize(size);
      hold = true;
      const blocked = page.waitForRequest(
        (r) => r.method() === 'POST' && r.postDataJSON()?.command === 'workspace.snapshot',
      );
      await data.api('agent.update', {
        id: data.state.agents[0].id,
        title: 'Export while refresh waits ' + size.width,
      });
      await blocked;
      await expect.poll(() => Boolean(release)).toBe(true);
      const download = page.waitForEvent('download', { timeout: 5000 });
      await page.getByRole('button', { name: 'Export JSON', exact: true }).click();
      const file = await download;
      expect(file.suggestedFilename()).toBe('agentdesk-workspace.json');
      const path = await file.path();
      expect(JSON.parse(readFileSync(path!, 'utf8')).data.agents.length).toBeGreaterThan(0);
      hold = false;
      const finished = page.waitForResponse(
        (r) =>
          r.request().method() === 'POST' &&
          r.request().postDataJSON()?.command === 'workspace.snapshot',
      );
      release!();
      release = undefined;
      await finished;
      expect((await auditPage(page)).findings, String(size.width)).toEqual([]);
    }
  } finally {
    release?.();
    host.close();
    await context.close();
  }
});
