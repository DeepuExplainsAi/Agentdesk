import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { auditPage } from '../../scripts/audit/geometry';
import { states, nav } from '../../scripts/audit/catalog';

for (const width of [1440, 1024, 390])
  test(`reported usage filters, cache accounting, refresh recovery and scoped messages at ${width}`, async ({
    browser,
  }, testInfo) => {
    let interruptedRequests = 0;
    const fixture = createServer(async (request, response) => {
      let body = '';
      for await (const chunk of request) body += chunk;
      const input = JSON.parse(body);
      const known = input.model === 'cached';
      if (input.model === 'interrupted') {
        interruptedRequests++;
        if (input.messages.some((message: { role: string }) => message.role === 'tool')) {
          response.writeHead(503);
          response.end('Local fixture interrupted');
          return;
        }
        response.setHeader('Content-Type', 'text/event-stream');
        response.end(
          'data: ' +
            JSON.stringify({
              choices: [
                {
                  delta: {
                    tool_calls: [
                      {
                        index: 0,
                        id: 'usage-tool',
                        type: 'function',
                        function: { name: 'teammates', arguments: '{}' },
                      },
                    ],
                  },
                  finish_reason: 'tool_calls',
                },
              ],
              usage: {
                prompt_tokens: 100,
                completion_tokens: 20,
                cost: 0.25,
                prompt_tokens_details: { cached_tokens: 60, cache_creation_tokens: 10 },
              },
            }) +
            '\n\ndata: [DONE]\n\n',
        );
        return;
      }
      response.setHeader('Content-Type', 'text/event-stream');
      response.end(
        'data: ' +
          JSON.stringify({
            choices: [{ delta: { content: 'Usage fixture reply' }, finish_reason: 'stop' }],
            usage: known
              ? {
                  prompt_tokens: 100,
                  completion_tokens: 20,
                  cost: 0.25,
                  prompt_tokens_details: { cached_tokens: 60, cache_creation_tokens: 10 },
                }
              : { prompt_tokens: 15, completion_tokens: 5 },
          }) +
          '\n\ndata: [DONE]\n\n',
      );
    });
    await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
    const host = await auditServer('usage-accounting', { AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1' });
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
        name: 'Usage local fixture',
        baseUrl: `http://127.0.0.1:${(fixture.address() as { port: number }).port}/v1`,
        models: ['cached', 'unknown', 'interrupted'],
      });
      const known = await api('agent.create', {
        name: 'Usage known',
        provider: provider.id,
        model: 'cached',
      });
      const unknown = await api('agent.create', {
        name: 'Usage unknown',
        provider: provider.id,
        model: 'unknown',
      });
      for (const [index, agent] of [known, known, unknown].entries()) {
        const delivery = await api('message.send', {
          agentId: agent.id,
          text: 'Reported local fixture ' + index,
          clientMessageId: 'usage-fixture-' + index,
        });
        await expect
          .poll(
            async () =>
              (await api('workspace.snapshot')).deliveries.find(
                (row: { id: string }) => row.id === delivery.id,
              )?.status,
          )
          .toBe('complete');
      }
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      const openUsage = async () => nav(page, 'Usage');
      await openUsage();
      const total = (name: string) =>
        page
          .locator('.usage-totals > div')
          .filter({ has: page.locator('span').filter({ hasText: new RegExp('^' + name + '$') }) })
          .locator('strong');
      await expect(total('Uncached input')).toHaveText('Not reported');
      await expect(total('User messages')).toHaveText('3');
      await expect(total('Completed assistant messages')).toHaveText('3');
      await page.getByRole('combobox', { name: 'Usage agent', exact: true }).selectOption(known.id);
      await expect(total('Uncached input')).toHaveText('60');
      await expect(total('Cached input')).toHaveText('120');
      await expect(total('Cache creation')).toHaveText('20');
      await expect(total('Cache hit rate')).toHaveText('60%');
      await expect(total('User messages')).toHaveText('2');
      await expect(total('Completed assistant messages')).toHaveText('2');
      await page
        .getByRole('combobox', { name: 'Usage agent', exact: true })
        .selectOption(unknown.id);
      await expect(page.locator('.usage-summary h1')).toHaveText('No cost estimate');
      await expect(total('Uncached input')).toHaveText('Not reported');
      await expect(total('User messages')).toHaveText('1');
      await page.getByRole('combobox', { name: 'Usage agent', exact: true }).selectOption(known.id);
      await page.getByRole('combobox', { name: 'Metric', exact: true }).selectOption('tokens');
      await expect(page.locator('.usage-summary h1')).toHaveText('240');
      const metric = page.getByRole('combobox', { name: 'Metric', exact: true });
      await metric.focus();
      await page.keyboard.press('Home');
      await page.keyboard.press('Enter');
      await expect(page.locator('.usage-summary h1')).toHaveText('$0.50');
      await page.keyboard.press('End');
      await page.keyboard.press('Enter');
      await expect(page.locator('.usage-summary h1')).toHaveText('240');
      const today = new Date().toISOString().slice(0, 10);
      await page.getByRole('button', { name: today + ' · 240', exact: true }).click();
      await expect(page.locator('.usage-breakdown > div')).toHaveCount(2);
      await page.getByRole('button', { name: 'Clear day filter: ' + today, exact: true }).click();
      await page.getByRole('button', { name: 'Model', exact: true }).click();
      await expect(page.locator('.usage-breakdown')).toContainText('cached');
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Export recorded usage CSV', exact: true }).click();
      const exported = await download;
      const csv = readFileSync((await exported.path())!, 'utf8');
      expect(csv.split('\r\n')).toHaveLength(3);
      expect(csv).toContain('cached_input_tokens');
      expect(csv).toContain('"60","10","true","true"');
      const tomorrow = new Date(Date.parse(today) + 86400000).toISOString().slice(0, 10);
      await page.getByLabel('Usage from', { exact: true }).fill(tomorrow);
      await expect(page.getByRole('alert')).toContainText('Start date must not be after');
      await expect(
        page.getByRole('button', { name: 'Export recorded usage CSV', exact: true }),
      ).toBeDisabled();
      await page.getByLabel('Usage to', { exact: true }).fill(tomorrow);
      await expect(total('User messages')).toHaveText('0');
      await expect(total('Processed tokens with cache reads')).toHaveText('Not reported');
      await page.getByRole('combobox', { name: 'Date range', exact: true }).selectOption('all');
      await expect(page.locator('.usage-summary h1')).toHaveText('240');
      const timestampBeforeFailure = (await page.locator('.usage-collection').textContent()) || '';
      let interrupt = true;
      await page.route('**/api/command', async (route) => {
        if (interrupt && route.request().postDataJSON()?.command === 'workspace.snapshot')
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Local usage refresh interruption' }),
          });
        else await route.continue();
      });
      await page.getByRole('button', { name: 'Refresh', exact: true }).click();
      await expect(page.getByRole('alert')).toContainText('Local usage refresh interruption');
      await expect(page.locator('.usage-collection')).toHaveText(timestampBeforeFailure);
      await expect(page.locator('.usage-summary h1')).toHaveText('240');
      await page.screenshot({ path: testInfo.outputPath('refresh-error.png') });
      interrupt = false;
      await page.getByRole('alert').getByRole('button', { name: 'Refresh', exact: true }).click();
      await expect(page.getByRole('alert')).toHaveCount(0);
      await page.reload();
      await openUsage();
      await expect(page.getByRole('combobox', { name: 'Usage agent', exact: true })).toHaveValue(
        known.id,
      );
      await expect(page.getByRole('combobox', { name: 'Metric', exact: true })).toHaveValue(
        'tokens',
      );
      await expect(page.getByRole('combobox', { name: 'Date range', exact: true })).toHaveValue(
        'all',
      );
      await expect(page.locator('.usage-summary h1')).toHaveText('240');
      await page.getByText('About these estimates', { exact: true }).click();
      await expect(page.locator('.usage-estimates p')).toBeVisible();
      await expect(page.locator('.usage-collection')).toContainText('Recorded since');
      expect((await auditPage(page)).findings).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath('usage.png') });
      await nav(page, 'Agents');
      await states
        .find((state) => state.id === 'agent-usage')!
        .open({ page, base: host.base, api, state: await api('workspace.snapshot') });
      const scoped = page.locator('.side-panel .usage-page');
      await expect(
        scoped.getByRole('combobox', { name: 'Usage agent', exact: true }),
      ).toBeDisabled();
      const scopedId = await scoped
        .getByRole('combobox', { name: 'Usage agent', exact: true })
        .inputValue();
      expect([known.id, unknown.id]).toContain(scopedId);
      await expect(
        scoped
          .locator('.usage-totals > div')
          .filter({ hasText: 'User messages' })
          .locator('strong'),
      ).toHaveText(scopedId === known.id ? '2' : '1');
      expect((await auditPage(page)).findings).toEqual([]);
      expect(errors).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath('scoped-usage.png') });
      await page.getByRole('button', { name: 'Close side panel', exact: true }).click();
      const interrupted = await api('agent.create', {
        name: 'Usage interrupted',
        provider: provider.id,
        model: 'interrupted',
      });
      await api('provider.backups', {
        agentId: interrupted.id,
        models: [{ provider: provider.id, model: 'cached' }],
      });
      await nav(page, 'Agents');
      if (!(await page.locator('aside.sidebar').isVisible()))
        await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
      await page.locator('.agent-hit').filter({ hasText: 'Usage interrupted' }).click();
      await page
        .getByRole('textbox', { name: 'Message Usage interrupted', exact: true })
        .fill('Interrupt after recorded tool activity');
      await page.getByRole('button', { name: 'Send message', exact: true }).click();
      await expect(
        page
          .locator('.message-text')
          .filter({ hasText: 'Provider interrupted after tool activity' }),
      ).toBeVisible();
      expect(interruptedRequests).toBe(2);
      await expect(
        page.getByRole('button', { name: 'Retry failed turn', exact: true }),
      ).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath('tool-interruption.png') });
      await openUsage();
      await page
        .getByRole('combobox', { name: 'Usage agent', exact: true })
        .selectOption(interrupted.id);
      await expect(page.locator('.usage-summary h1')).toHaveText('Not reported');
      await expect(total('Cached input')).toHaveText('Not reported');
      await page.getByRole('combobox', { name: 'Metric', exact: true }).selectOption('cost');
      await expect(page.locator('.usage-summary h1')).toHaveText('$0.25');
      expect(errors).toEqual([]);
    } finally {
      await context.close();
      host.close();
      fixture.closeAllConnections();
      await new Promise<void>((resolve) => fixture.close(() => resolve()));
    }
  });
