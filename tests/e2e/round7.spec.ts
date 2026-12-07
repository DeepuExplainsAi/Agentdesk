import { test, expect } from '@playwright/test';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, nav } from '../../scripts/audit/catalog';
test('browser voice runs speech-in/model/speech-out fixture cycle and interrupt without a microphone service', async ({
  browser,
}) => {
  test.setTimeout(60000);
  const server = await auditServer('round7-voice');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: server.base } });
  try {
    const { api } = await fixtures(context.request, server.base, false);
    await api('agent.create', { name: 'Voice fixture' });
    await context.addInitScript(() => {
      class R {
        onresult: any;
        onend: any;
        onerror: any;
        start() {
          setTimeout(
            () => this.onresult?.({ results: [[{ transcript: 'Fixture spoken turn' }]] }),
            20,
          );
        }
        stop() {
          this.onend?.();
        }
        abort() {}
      }
      (window as any).SpeechRecognition = R;
      (window as any).SpeechSynthesisUtterance = class {
        text: string;
        onend: any;
        constructor(t: string) {
          this.text = t;
        }
      };
      Object.defineProperty(window, 'speechSynthesis', {
        value: {
          speak: (u: any) => {
            (window as any).spokenFixture = u.text;
            setTimeout(() => u.onend?.(), 30);
          },
          cancel() {},
          getVoices: () => [],
        },
      });
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(server.base);
    await page.locator('.agent-hit').first().click();
    await page.getByRole('button', { name: 'Voice conversation', exact: true }).click();
    await page.getByRole('button', { name: 'Start browser voice', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Playback finished' })).toBeVisible({
      timeout: 20000,
    });
    expect(await page.evaluate(() => (window as any).spokenFixture)).toMatch(/offline demo/i);
    await page.getByRole('button', { name: 'Start browser voice', exact: true }).click();
    await page.getByRole('button', { name: 'Interrupt voice and model' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Interrupted' })).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    server.close();
  }
});
test('shared tables, saved sidebar tab and token static publication use real persisted records', async ({
  browser,
}) => {
  test.setTimeout(60000);
  const server = await auditServer('round7-web');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: server.base } });
  try {
    const { api } = await fixtures(context.request, server.base, false);
    const a = await api('agent.create', { name: 'Web fixture' });
    const t = await api('table.save', {
      name: 'Shared fixture',
      columns: ['Name'],
      grants: [{ agentId: a.id, write: false }],
    });
    await api('table.rows', { id: t.id, rows: [['Stored fixture']] });
    await api('user.preferences', { value: { tabs: [{ name: 'Only unread', filter: 'Unread' }] } });
    const site = await api('site.publish', {
      agentId: a.id,
      name: 'Fixture publication',
      files: [{ path: 'index.html', content: '<h1>Stored site fixture</h1>' }],
    });
    const page = await context.newPage();
    await page.goto(server.base);
    await expect(page.getByRole('button', { name: 'Only unread', exact: true })).toBeVisible();
    await nav(page, 'Library');
    expect((await api('table.list', { agentId: a.id }))[0].rows[0][0]).toBe('Stored fixture');
    const response = await context.request.get(`${server.base}/published/${site.token}/index.html`);
    expect(await response.text()).toContain('Stored site fixture');
    expect(response.headers()['content-security-policy']).toContain('sandbox');
    await api('site.toggle', { id: site.id, enabled: false });
    expect(
      (await context.request.get(`${server.base}/published/${site.token}/index.html`)).status(),
    ).toBe(404);
  } finally {
    await context.close();
    server.close();
  }
});

test('sidebar drag order persists and saved named queries filter real agent records', async ({
  browser,
}) => {
  test.setTimeout(60000);
  const server = await auditServer('round7-sidebar');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: server.base } });
  try {
    const { api } = await fixtures(context.request, server.base, false);
    const a = await api('agent.create', { name: 'First fixture' }),
      b = await api('agent.create', { name: 'Second fixture' });
    const page = await context.newPage();
    await page.goto(server.base);
    const source = page
        .locator('.agent-row')
        .filter({ has: page.getByRole('button', { name: 'Open Second fixture', exact: true }) }),
      target = page
        .locator('.agent-row')
        .filter({ has: page.getByRole('button', { name: 'Open First fixture', exact: true }) });
    await source.dragTo(target);
    await expect
      .poll(async () => {
        const s = await api('workspace.snapshot');
        return s.agents.sort((a: any, b: any) => a.order - b.order)[0].id;
      })
      .toBe(b.id);
    await api('user.preferences', {
      value: {
        tabs: [
          { name: 'First only', filter: 'All chats', query: 'First fixture' },
          { name: 'Second only', filter: 'All chats', query: 'Second fixture' },
        ],
      },
    });
    await page.reload();
    await page.getByRole('button', { name: 'First only', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Open First fixture', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Open Second fixture', exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole('button', { name: 'Second only', exact: true })
      .dragTo(page.getByRole('button', { name: 'First only', exact: true }));
    await expect.poll(async () => (await api('user.preferences')).tabs[0].name).toBe('Second only');
    await page.reload();
    await expect(page.locator('.agent-row').first()).toContainText('Second fixture');
  } finally {
    await context.close();
    server.close();
  }
});

test('recorded shortcuts reject conflicts and work globally after persistence', async ({
  browser,
}) => {
  test.setTimeout(60000);
  const server = await auditServer('round7-shortcuts');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: server.base } });
  try {
    const { api } = await fixtures(context.request, server.base, false);
    await api('agent.create', { name: 'Shortcut fixture' });
    await api('user.preferences', { value: { shortcuts: { settings: 'Mod+Alt+G' } } });
    const page = await context.newPage();
    await page.goto(server.base);
    await page.locator('.page-rail').waitFor();
    await page.keyboard.press('Control+Alt+G');
    await expect(page.getByRole('dialog', { name: 'Settings', exact: true })).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Settings sections' })
      .getByRole('button', { name: 'Keyboard', exact: true })
      .click();
    const recorder = page.getByLabel('Shortcut library', { exact: true });
    await recorder.focus();
    await page.keyboard.press('Control+Alt+G');
    await page.getByRole('button', { name: 'Save shortcuts', exact: true }).click();
    await expect(page.locator('.toast[role=status]')).toContainText('Shortcut conflict');
    await recorder.focus();
    await page.keyboard.press('Control+Alt+Y');
    await page.getByRole('button', { name: 'Save shortcuts', exact: true }).click();
    await expect
      .poll(async () => (await api('user.preferences')).shortcuts.library)
      .toBe('Mod+Alt+Y');
    await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
    await page.keyboard.press('Control+Alt+Y');
    await expect(page.getByRole('heading', { name: 'All files', exact: true })).toBeVisible();
    await page.reload();
    await page.locator('.page-rail').waitFor();
    await page.keyboard.press('Control+Alt+G');
    await expect(page.getByRole('dialog', { name: 'Settings', exact: true })).toBeVisible();
  } finally {
    await context.close();
    server.close();
  }
});
