import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, states } from '../../scripts/audit/catalog';

test('reach screens expose accessible labelled controls and operations preserve live data', async ({
  browser,
}) => {
  test.setTimeout(120000);
  const host = await auditServer('reach-accessibility');
  const ctx = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(ctx.request, host.base, true);
    const page = await ctx.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    for (const id of [
      'operations-status',
      'phone-companion',
      'external-messaging',
      'appearance-controls',
      'public-adapters',
    ]) {
      await page.goto(host.base);
      await page.locator('.page-rail').waitFor();
      await states.find((s) => s.id === id)!.open({ page, base: host.base, ...data });
      if (id === 'phone-companion') {
        const errors: string[] = [];
        page.on('console', (m) => {
          if (m.type() === 'error') errors.push(m.text());
        });
        await ctx.clearPermissions();
        await page.locator('.companion-summary').click();
        await page.getByRole('button', { name: 'Enable device push', exact: true }).click();
        await expect(
          page.getByText('Push permission or service unavailable', { exact: true }),
        ).toBeVisible();
        expect(await data.api('push.devices')).toEqual([]);
        expect(errors).toEqual([]);
      }
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(
        axe.violations.filter((v) => ['critical', 'serious'].includes(v.impact || '')),
        id,
      ).toEqual([]);
    }
    expect((await data.api('operations.integrity')).ok).toBe(true);
    const before = (await data.api('workspace.snapshot')).agents.length;
    const backup = await data.api('operations.backup');
    expect((await data.api('operations.dryrun', { name: backup.name })).valid).toBe(true);
    expect((await data.api('workspace.snapshot')).agents.length).toBe(before);
  } finally {
    await ctx.close();
    host.close();
  }
});

test('installed worker serves an offline shell without caching authenticated API content', async ({
  browser,
}) => {
  const host = await auditServer('pwa-offline');
  const ctx = await browser.newContext({
    extraHTTPHeaders: { Origin: host.base },
    serviceWorkers: 'allow',
  });
  try {
    await fixtures(ctx.request, host.base, false);
    const page = await ctx.newPage();
    await page.goto(host.base);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    expect(await page.locator('link[rel=manifest]').count()).toBe(1);
    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      return (
        await Promise.all(
          keys.map(async (k) =>
            (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname),
          ),
        )
      ).flat();
    });
    expect(cached.some((p) => p.startsWith('/api') || p === '/')).toBe(false);
    await ctx.setOffline(true);
    await page.goto(host.base + '/offline-fixture');
    await expect(page.getByRole('heading', { name: 'AgentDesk is offline' })).toBeVisible();
  } finally {
    await ctx.close();
    host.close();
  }
});

test('extension HTTP pairing, per-site read denial and revocation are enforced across the real server boundary', async ({
  browser,
}) => {
  const host = await auditServer('extension-routes');
  const ctx = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const { api } = await fixtures(ctx.request, host.base, true);
    const agent = (await api('workspace.snapshot')).agents[0];
    const code = await api('extension.code');
    const origin = 'chrome-extension://' + 'a'.repeat(32);
    const pair = await ctx.request.post(host.base + '/extension-api/pair', {
      headers: { Origin: origin },
      data: { code: code.code },
    });
    expect(pair.ok()).toBe(true);
    const device = await pair.json(),
      headers = { Origin: origin, Authorization: 'Bearer ' + device.token };
    const body = {
      agentId: agent.id,
      text: 'Untrusted fixture page',
      url: 'https://example.org',
      read: true,
    };
    expect(
      (await ctx.request.post(host.base + '/extension-api/send', { headers, data: body })).status(),
    ).toBe(403);
    await api('extension.grant', { id: device.id, origin: 'https://example.org', allowed: true });
    expect(
      (await ctx.request.post(host.base + '/extension-api/send', { headers, data: body })).ok(),
    ).toBe(true);
    await api('extension.revoke', { id: device.id });
    expect(
      (await ctx.request.post(host.base + '/extension-api/agents', { headers, data: {} })).status(),
    ).toBe(403);
  } finally {
    await ctx.close();
    host.close();
  }
});
