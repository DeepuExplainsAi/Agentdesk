import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { nav } from '../../scripts/audit/catalog';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { Core } from '../../server/core';
import { Store } from '../../server/db';
import { auditPage } from '../../scripts/audit/geometry';

for (const width of [1440, 1024, 390])
  test(`delegated chain shows real progress, retry, peer navigation and persisted combined answer at ${width}`, async ({
    browser,
  }) => {
    let writerId = '',
      reviewerId = '';
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const requests: {
      model: string;
      tools?: unknown;
      messages: { role: string; content: string }[];
    }[] = [];
    const fixture = createServer(async (req, res) => {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw);
      requests.push(body);
      const last = body.messages.at(-1);
      const latestUser =
        [...body.messages].reverse().find((row: { role: string }) => row.role === 'user')
          ?.content || '';
      const summary = latestUser.startsWith('Combine the teammate results');
      let delta: unknown;
      if (latestUser === 'Local scheduled fixture task')
        delta = { content: 'Scheduled fixture task ran now.' };
      else if (latestUser === 'Schedule weekday review' && last.role === 'tool')
        delta = { content: 'Scheduled actual routine: ' + last.content };
      else if (latestUser === 'Schedule weekday review')
        delta = {
          tool_calls: [
            {
              index: 0,
              id: 'schedule-once',
              type: 'function',
              function: {
                name: 'schedule_task',
                arguments: JSON.stringify({
                  name: 'Weekday review',
                  prompt: 'Local scheduled fixture task',
                  cron: '0 9 * * 1-5',
                  timezone: 'Asia/Kolkata',
                }),
              },
            },
          ],
        };
      else if (body.model === 'reviewer') {
        await gate;
        delta = { content: 'Reviewed the local draft: include the constraint.' };
      } else if (summary)
        delta = {
          content:
            body.model === 'writer'
              ? 'Draft updated with review: include the constraint.'
              : 'Combined answer\n- Writer: draft updated\n- Reviewer: include the constraint.',
        };
      else if (last.role === 'tool') delta = { content: 'Waiting for teammate results.' };
      else
        delta = {
          tool_calls: [
            {
              index: 0,
              id: body.model + '-delegate',
              type: 'function',
              function: {
                name: 'delegate',
                arguments: JSON.stringify({
                  toId: body.model === 'lead' ? writerId : reviewerId,
                  text:
                    body.model === 'lead'
                      ? 'Write a draft and obtain review'
                      : 'Review this local draft',
                }),
              },
            },
          ],
        };
      res.setHeader('Content-Type', 'text/event-stream');
      res.end('data: ' + JSON.stringify({ choices: [{ delta }] }) + '\n\ndata: [DONE]\n\n');
    });
    await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
    const host = await auditServer('delegation-ui', { AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1' });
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
        name: 'Local delegation HTTP fixture',
        baseUrl: 'http://127.0.0.1:' + (fixture.address() as { port: number }).port + '/v1',
        models: ['lead', 'writer', 'reviewer'],
      });
      const lead = await api('agent.create', {
        name: 'Lead',
        provider: provider.id,
        model: 'lead',
      });
      const writer = await api('agent.create', {
        name: 'Writer',
        provider: provider.id,
        model: 'writer',
      });
      writerId = writer.id;
      const reviewer = await api('agent.create', {
        name: 'Reviewer',
        provider: provider.id,
        model: 'reviewer',
      });
      reviewerId = reviewer.id;
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      if (!(await page.locator('aside.sidebar').isVisible()))
        await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
      await page.getByRole('button', { name: 'Open Lead', exact: true }).click();
      const composer = page.getByRole('textbox', { name: 'Message Lead', exact: true });
      await composer.fill('Prepare a reviewed local draft');
      await composer.press('Enter');
      const progress = page.locator('.delegation-card');
      await expect(progress).toContainText('Teammates messaged: 1');
      await expect(progress).toContainText('Waiting for replies 0/1');
      await progress.getByRole('button', { name: 'Writer', exact: true }).click();
      await expect(
        page.getByRole('textbox', { name: 'Message Writer', exact: true }),
      ).toBeVisible();
      await expect(page.locator('.delegation-card')).toContainText('Reviewer');
      if (!(await page.locator('aside.sidebar').isVisible()))
        await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
      await page.getByRole('button', { name: 'Open Lead', exact: true }).click();
      const state = await api('workspace.snapshot');
      const root = state.deliveries.find(
        (row: { agentId: string; parentDeliveryId?: string; text: string }) =>
          row.agentId === lead.id &&
          !row.parentDeliveryId &&
          row.text === 'Prepare a reviewed local draft',
      );
      const core = new Core(new Store(host.dir));
      try {
        core.delivery({ ...core.getDelivery(root.id), repliesPaused: true });
      } finally {
        core.store.close();
      }
      await page.reload();
      await expect(page.locator('.delegation-card')).toContainText('Reply synthesis paused');
      release();
      await expect
        .poll(async () => {
          const s = await api('workspace.snapshot');
          return s.deliveries.some(
            (row: { agentId: string; summaryFor?: string; status: string }) =>
              row.agentId === writer.id && row.summaryFor && row.status === 'complete',
          );
        })
        .toBe(true);
      let fail = true;
      await page.route('**/api/command', async (route) => {
        if (route.request().postDataJSON().command === 'delivery.resumeReplies' && fail)
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Reply recovery fixture unavailable' }),
          });
        else await route.continue();
      });
      await page.getByRole('button', { name: 'Resume replies', exact: true }).click();
      await expect(
        page.getByRole('alert').filter({ hasText: 'Reply recovery fixture unavailable' }),
      ).toBeVisible();
      fail = false;
      await page.getByRole('button', { name: 'Resume replies', exact: true }).click();
      await expect(
        page.locator('.message.assistant').filter({ hasText: 'Combined answer' }),
      ).toContainText('Reviewer: include the constraint');
      await expect(
        page.locator('.message.system').filter({ hasText: 'Update from Writer' }),
      ).toHaveCount(1);
      await expect(page.locator('.delegation-card')).toContainText('Replies received 1/1');
      await page.reload();
      await expect(
        page.locator('.message.assistant').filter({ hasText: 'Combined answer' }),
      ).toBeVisible();
      await expect(page.locator('.delegation-card')).toContainText('Replies received 1/1');
      expect((await page.locator('.timeline').boundingBox())!.height).toBeGreaterThanOrEqual(120);
      const geometry = await auditPage(page);
      expect(geometry.findings).toEqual([]);
      expect(errors).toEqual([]);
      mkdirSync('artifacts/round16/delegation', { recursive: true });
      await page.screenshot({
        path: `artifacts/round16/delegation/${width}-combined.png`,
        fullPage: true,
      });
      const summaries = requests.filter((body) =>
        body.messages.some(
          (row) => row.role === 'user' && row.content?.startsWith('Combine the teammate results'),
        ),
      );
      expect(summaries).toHaveLength(2);
      expect(summaries.every((body) => !body.tools)).toBe(true);
      if (width === 1440) {
        await composer.fill('Schedule weekday review');
        await composer.press('Enter');
        await expect(
          page.locator('.message.assistant').filter({ hasText: 'Scheduled actual routine:' }),
        ).toContainText('Asia/Kolkata');
        await expect(
          page.locator('.message.assistant').filter({ hasText: 'Scheduled fixture task ran now.' }),
        ).toBeVisible();
        const state = await api('workspace.snapshot');
        expect(state.routines).toHaveLength(1);
        const routine = state.routines[0];
        expect(routine.cron).toBe('0 9 * * 1-5');
        await expect(
          page.locator('.message.assistant').filter({ hasText: 'Scheduled actual routine:' }),
        ).toContainText(routine.id);
        await nav(page, 'Schedule');
        await expect(page.locator('.routine-list')).toContainText('Weekday review');
        await expect(page.locator('.routine-list')).toContainText('0 9 * * 1-5');
        await expect(page.locator('.routine-list')).not.toContainText('00:00');
        await page.reload();
        await nav(page, 'Schedule');
        await expect(page.locator('.routine-list')).toContainText('Asia/Kolkata');
      }
    } finally {
      release();
      await context.close();
      host.close();
      fixture.closeAllConnections();
      await new Promise<void>((resolve) => fixture.close(() => resolve()));
    }
  });
