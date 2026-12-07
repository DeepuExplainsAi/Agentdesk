import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { auditPage } from '../../scripts/audit/geometry';

for (const width of [1440, 1024, 390])
  test(`docked conversation tools keep answers scoped and recoverable at ${width}`, async ({
    browser,
  }) => {
    const prompts: string[] = [];
    const fixture = createServer(async (req, res) => {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw);
      const prompt =
        [...body.messages].reverse().find((row: any) => row.role === 'user')?.content || '';
      prompts.push(prompt);
      const side = prompt.includes('<chat>');
      const content = side
        ? prompt.includes('CHOSEN-ONLY') &&
          !prompt.includes('MAIN-PRIVATE') &&
          !prompt.includes('SIBLING-PRIVATE')
          ? 'Scoped answer: selected thread decisions.'
          : 'WRONG CHAT CONTEXT'
        : 'Acknowledged.';
      res.setHeader('Content-Type', 'text/event-stream');
      res.end(
        'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\ndata: [DONE]\n\n',
      );
    });
    await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + (fixture.address() as { port: number }).port;
    const argv = ['-e', 'process.stdout.write("SCOPED-OUTPUT")'];
    const host = await auditServer('conversation-panels', {
      AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1',
      AGENTDESK_TERMINAL: '1',
      AGENTDESK_TERMINAL_ALLOWLIST: JSON.stringify([{ command: process.execPath, args: argv }]),
    });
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
        name: 'Local side-call fixture',
        baseUrl: origin + '/v1',
        models: ['reader'],
      });
      const agent = await api('agent.create', {
        name: 'Reader',
        provider: provider.id,
        model: 'reader',
      });
      const sibling = await api('thread.create', { agentId: agent.id, name: 'Sibling' });
      const chosen = await api('thread.create', { agentId: agent.id, name: 'Selected thread' });
      for (const [conversationId, text] of [
        [agent.id, 'MAIN-PRIVATE'],
        [sibling.id, 'SIBLING-PRIVATE'],
        [chosen.id, 'CHOSEN-ONLY'],
      ]) {
        const delivery = await api('message.send', {
          agentId: agent.id,
          conversationId,
          text,
          clientMessageId: 'seed-' + conversationId,
          attachments:
            conversationId === agent.id
              ? [{ name: 'notes.txt', size: 5, content: 'data:text/plain;base64,aGVsbG8=' }]
              : undefined,
        });
        await expect
          .poll(
            async () =>
              (await api('workspace.snapshot')).deliveries.find(
                (row: any) => row.id === delivery.id,
              )?.status,
          )
          .toBe('complete');
      }
      const before = (await api('workspace.snapshot')).messages;
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      if (!(await page.locator('aside.sidebar').isVisible()))
        await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
      await page.getByRole('button', { name: 'Open Reader', exact: true }).click();
      const panel = page.locator('.side-panel');
      const launch = async (name: string) => {
        await page.getByRole('button', { name: 'Open side panel', exact: true }).click();
        await panel.getByRole('button', { name: 'Open ' + name, exact: true }).click();
      };
      // Select a real thread using the docked launcher, not an internal test-only route.
      await launch('Threads');
      await panel.getByRole('button', { name: 'Selected thread', exact: true }).click();
      await panel.getByRole('button', { name: 'Panel menu', exact: true }).click();
      await panel.getByRole('button', { name: 'Open Ask about this chat', exact: true }).click();
      const question = panel.getByRole('textbox', {
        name: 'Your question about this chat',
        exact: true,
      });
      await expect(
        panel.getByRole('button', { name: 'Ask side question', exact: true }),
      ).toBeDisabled();
      await question.fill('Which decisions did we make?');
      await question.press('Tab');
      await page.keyboard.press('Enter');
      await expect(panel.locator('.side-answer')).toContainText(
        'Scoped answer: selected thread decisions.',
      );
      await expect(panel).not.toContainText('WRONG CHAT CONTEXT');
      expect((await api('workspace.snapshot')).messages).toEqual(before);
      expect((await auditPage(page)).findings).toEqual([]);
      mkdirSync('artifacts/round16/panels/journeys', { recursive: true });
      await page.screenshot({ path: `artifacts/round16/panels/journeys/${width}-side-answer.png` });
      // A transport failure retains the draft; a fresh submit genuinely recovers.
      await page.route('**/api/command', async (route) => {
        if (route.request().postDataJSON()?.command === 'agent.question') {
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Local connection interrupted' }),
          });
        } else await route.continue();
      });
      await question.fill('Keep this draft');
      await panel.getByRole('button', { name: 'Ask side question', exact: true }).click();
      await expect(panel.getByRole('alert')).toContainText('Local connection interrupted');
      await expect(question).toHaveValue('Keep this draft');
      await page.unroute('**/api/command');
      await panel.getByRole('button', { name: 'Ask side question', exact: true }).click();
      await expect(panel.locator('.side-answer')).toHaveCount(2);
      await panel.getByRole('button', { name: 'Panel menu', exact: true }).click();
      await panel.getByRole('button', { name: 'Open Big picture', exact: true }).click();
      await panel.getByRole('button', { name: 'Refresh overview', exact: true }).click();
      await expect(panel.locator('.side-answer')).toContainText(
        'Scoped answer: selected thread decisions.',
      );
      expect(prompts.at(-1)).toContain('Distinguish facts from assumptions');
      await page.screenshot({ path: `artifacts/round16/panels/journeys/${width}-overview.png` });
      await panel.getByRole('button', { name: 'Panel menu', exact: true }).click();
      await panel.getByRole('button', { name: 'Open Terminal', exact: true }).click();
      await panel
        .getByRole('textbox', { name: 'Terminal executable', exact: true })
        .fill(process.execPath);
      await panel
        .getByRole('textbox', { name: 'Terminal arguments JSON', exact: true })
        .fill(JSON.stringify(argv));
      await panel.getByRole('button', { name: 'Run terminal command', exact: true }).click();
      await expect(panel.locator('article pre')).toContainText('SCOPED-OUTPUT');
      const other = await api('agent.create', { name: 'Other reader' });
      expect((await api('terminal.status', { agentId: other.id })).jobs).toHaveLength(0);
      await page.screenshot({ path: `artifacts/round16/panels/journeys/${width}-terminal.png` });
      await panel.getByRole('button', { name: 'Panel menu', exact: true }).click();
      await panel.getByRole('button', { name: 'Open Files', exact: true }).click();
      const downloaded = page.waitForEvent('download');
      await panel.getByRole('link', { name: 'notes.txt', exact: true }).click();
      expect((await downloaded).suggestedFilename()).toBe('notes.txt');
      await panel.getByRole('button', { name: 'Panel menu', exact: true }).click();
      await panel.getByRole('button', { name: 'Open Browser', exact: true }).click();
      await expect(panel.locator('.browser-pane')).toBeVisible();
      await panel.getByRole('button', { name: 'Panel menu', exact: true }).click();
      await panel.getByRole('button', { name: 'Open Agent settings', exact: true }).click();
      await expect(page.locator('.editing-agent')).toBeVisible();
      await page
        .locator('.editing-agent')
        .getByRole('button', { name: 'Cancel', exact: true })
        .click();
      await page.reload();
      await launch('Threads');
      await panel.getByRole('button', { name: 'Selected thread', exact: true }).click();
      await panel.getByRole('button', { name: 'Panel menu', exact: true }).click();
      await panel.getByRole('button', { name: 'Open Ask about this chat', exact: true }).click();
      await expect(panel.locator('.side-answer')).toHaveCount(2);
      await panel.getByRole('button', { name: 'Panel menu', exact: true }).click();
      await panel.getByRole('button', { name: 'Open Threads', exact: true }).click();
      await panel.getByRole('button', { name: 'Sibling', exact: true }).click();
      await panel.getByRole('button', { name: 'Panel menu', exact: true }).click();
      await panel.getByRole('button', { name: 'Open Ask about this chat', exact: true }).click();
      await expect(panel).toContainText('No side answers yet.');
      await expect(panel.locator('.side-answer')).toHaveCount(0);
      expect((await api('workspace.snapshot')).messages).toEqual(before);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
      host.close();
      fixture.closeAllConnections();
      await new Promise<void>((resolve) => fixture.close(() => resolve()));
    }
  });
