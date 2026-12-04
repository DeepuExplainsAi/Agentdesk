import { test, expect } from '@playwright/test';
import { auditServer } from '../../scripts/audit/server';
test('owner first-run, sign out/in, password rotation and protected routes', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const host = await auditServer('auth-e2e');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(host.base);
    await expect(page.getByRole('heading', { name: 'Create owner account' })).toBeVisible();
    await page.getByLabel('Email', { exact: true }).fill('browser-owner@example.test');
    await page.getByLabel('Password', { exact: true }).fill('Browser-fixture-password-123!');
    await page.getByRole('button', { name: 'Create owner', exact: true }).click();
    await expect(page.getByRole('navigation', { name: 'Pages' })).toBeVisible();
    const session = await (await context.request.get(host.base + '/api/session')).json();
    expect(session.user.role).toBe('owner');
    expect((await context.cookies()).find((c) => c.name === 'agentdesk_session')).toMatchObject({
      httpOnly: true,
      sameSite: 'Strict',
    });
    expect(
      (
        await context.request.post(host.base + '/api/command', {
          data: { command: 'workspace.snapshot' },
        })
      ).status(),
    ).toBe(403);
    await page.getByRole('button', { name: /^Use free models/ }).click();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page
      .getByRole('navigation', { name: 'Settings sections' })
      .getByRole('button', { name: 'Profile', exact: true })
      .click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Sign in to AgentDesk' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Sign in to AgentDesk' })).toBeVisible();
    await page.getByLabel('Email', { exact: true }).fill('browser-owner@example.test');
    await page.getByLabel('Password', { exact: true }).fill('Browser-fixture-password-123!');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('navigation', { name: 'Pages' })).toBeVisible();
    const active = await (await context.request.get(host.base + '/api/session')).json();
    const change = await context.request.post(host.base + '/api/auth/password', {
      data: {
        currentPassword: 'Browser-fixture-password-123!',
        password: 'Rotated-browser-password-456!',
      },
      headers: { 'X-CSRF-Token': active.csrf },
    });
    expect(change.ok()).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    try {
      await context.close();
    } finally {
      host.close();
    }
  }
});
