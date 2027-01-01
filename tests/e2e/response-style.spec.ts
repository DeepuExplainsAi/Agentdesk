import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { auditPage } from '../../scripts/audit/geometry';

for (const width of [1440, 1024, 390])
  test(`response style persists and changes actual streaming narration and in-app dock signal at ${width}`, async ({
    browser,
  }, testInfo) => {
    let hold = false;
    let released = false;
    const pending: (() => void)[] = [];
    const finish = () => {
      released = true;
      for (const end of pending.splice(0)) end();
    };
    const fixture = createServer(async (req, res) => {
      for await (const _ of req) {
        /* Drain the local fixture request. */
      }
      res.setHeader('Content-Type', 'text/event-stream');
      if (!hold) {
        res.end(
          'data: ' +
            JSON.stringify({ choices: [{ delta: { content: 'Fixture setup complete' } }] }) +
            '\n\ndata: [DONE]\n\n',
        );
        return;
      }
      res.write(
        'data: ' +
          JSON.stringify({ choices: [{ delta: { content: 'Fixture partial narration' } }] }) +
          '\n\n',
      );
      const end = () =>
        res.end(
          'data: ' +
            JSON.stringify({ choices: [{ delta: { content: ' and final result' } }] }) +
            '\n\ndata: [DONE]\n\n',
        );
      if (released) end();
      else pending.push(end);
    });
    await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
    const host = await auditServer('response-style', { AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1' });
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
      const provider = await api('provider.save', {
        name: 'Streaming fixture',
        baseUrl: `http://127.0.0.1:${(fixture.address() as { port: number }).port}/v1`,
        models: ['fixture-model'],
      });
      const agent = await api('agent.create', {
        name: 'Narration teammate',
        provider: provider.id,
        model: 'fixture-model',
      });
      const initial = await api('workspace.snapshot');
      for (const q of initial.questions) await api('question.answer', { id: q.id, skip: true });
      await expect
        .poll(async () =>
          (await api('workspace.snapshot')).deliveries.every(
            (d: { status: string }) => d.status === 'complete',
          ),
        )
        .toBe(true);
      hold = true;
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
        .fill('Personality');
      await settings.getByRole('button', { name: 'Personality', exact: true }).click();
      await settings
        .getByRole('combobox', { name: 'Response style', exact: true })
        .selectOption('final');
      await settings.getByRole('button', { name: 'Save Personality', exact: true }).click();
      await expect
        .poll(async () => (await api('workspace.snapshot')).settings.responseStyle)
        .toBe('final');
      await page.reload();
      await page
        .locator('.page-rail')
        .getByRole('button', { name: 'Workspace settings', exact: true })
        .click();
      await page.getByRole('button', { name: 'Server settings', exact: true }).click();
      await settings.getByRole('button', { name: 'Personality', exact: true }).click();
      await expect(
        settings.getByRole('combobox', { name: 'Response style', exact: true }),
      ).toHaveValue('final');
      await settings
        .locator('.settings-titlebar')
        .getByRole('button', { name: 'Close dialog', exact: true })
        .click();
      const run = await api('message.send', {
        agentId: agent.id,
        conversationId: agent.id,
        clientMessageId: 'style-fixture',
        text: 'Return the local fixture response',
      });
      await expect
        .poll(async () =>
          (await api('workspace.snapshot')).messages.some(
            (m: { text: string }) => m.text === 'Fixture partial narration',
          ),
        )
        .toBe(true);
      await expect(
        page.locator('.message-bubble').filter({ hasText: 'Fixture partial narration' }),
      ).toHaveCount(0);
      const dock = page.locator('.agent-dock').getByRole('button', {
        name: 'Switch to Narration teammate',
        exact: true,
        includeHidden: true,
      });
      await expect(dock).toHaveAttribute('data-working', 'false');
      await api('settings.update', { responseStyle: 'live' });
      await expect(
        page.locator('.message-bubble').filter({ hasText: 'Fixture partial narration' }),
      ).toBeVisible();
      await expect(dock).toHaveAttribute('data-working', 'true');
      await api('settings.update', { responseStyle: 'final' });
      await expect(
        page.locator('.message-bubble').filter({ hasText: 'Fixture partial narration' }),
      ).toHaveCount(0);
      finish();
      await expect
        .poll(
          async () =>
            (await api('workspace.snapshot')).deliveries.find(
              (d: { id: string }) => d.id === run.id,
            )?.status,
        )
        .toBe('complete');
      await expect(
        page
          .locator('.message-bubble')
          .filter({ hasText: 'Fixture partial narration and final result' }),
      ).toBeVisible();
      await expect(dock).toHaveAttribute('data-working', 'false');
      await page.screenshot({
        path: testInfo.outputPath(`final-narration-${width}.png`),
        fullPage: true,
      });
      expect((await auditPage(page)).findings).toEqual([]);
    } finally {
      finish();
      host.close();
      try {
        await context.close();
      } finally {
        fixture.closeAllConnections();
        await new Promise<void>((resolve, reject) =>
          fixture.close((e) => (e ? reject(e) : resolve())),
        );
      }
    }
  });
