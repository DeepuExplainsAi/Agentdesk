import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { auditPage } from '../../scripts/audit/geometry';

for (const width of [1440, 1024, 390])
  test(`workflow isolated runs, queue stop, output fallback and canvas persistence at ${width}`, async ({
    browser,
  }, testInfo) => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let requests = 0;
    const fixture = createServer(async (request, response) => {
      for await (const _ of request) {
        /* local fixture consumes its request */
      }
      requests++;
      if (requests === 1) await gate;
      response.setHeader('Content-Type', 'text/event-stream');
      response.end(
        'data: ' +
          JSON.stringify({ choices: [{ delta: { content: 'Verified step result' } }] }) +
          '\n\ndata: [DONE]\n\n',
      );
    });
    await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
    const host = await auditServer('workflow-steps', { AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1' });
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      extraHTTPHeaders: { Origin: host.base },
      permissions: ['clipboard-read', 'clipboard-write'],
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
        name: 'Workflow local fixture',
        baseUrl: `http://127.0.0.1:${(fixture.address() as { port: number }).port}/v1`,
        models: ['fixture-model'],
      });
      const agent = await api('agent.create', {
        name: 'Workflow worker',
        provider: provider.id,
        model: 'fixture-model',
      });
      const workflow = await api('workflow.create', {
        name: 'Isolated canvas',
        graph: {
          nodes: [
            {
              id: 'worker',
              kind: 'agent',
              name: 'Worker step',
              x: 0,
              y: 0,
              text: 'Perform one step',
              agentId: agent.id,
            },
            {
              id: 'output',
              kind: 'output',
              name: 'Output step',
              x: 340,
              y: 0,
              text: '',
              outputMode: 'notification',
              outputTitle: 'Receipt',
            },
          ],
          edges: [{ id: 'edge', from: 'worker', to: 'output', type: 'text' }],
        },
      });
      const busy = await api('message.send', {
        agentId: agent.id,
        text: 'Hold this initial task',
        clientMessageId: 'hold-task',
      });
      await expect.poll(() => requests).toBe(1);
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      await page
        .getByRole('navigation', { name: 'Pages', exact: true })
        .getByRole('button', { name: 'Workflows', exact: true })
        .click();
      const focus = async (name: string) => {
        await page.getByRole('searchbox', { name: 'Search canvas nodes', exact: true }).fill(name);
        await page
          .locator('.workflow-node-search-results')
          .getByRole('button', { name, exact: true })
          .first()
          .click();
        await page.getByRole('searchbox', { name: 'Search canvas nodes', exact: true }).fill('');
      };
      await page.getByRole('button', { name: 'Add note', exact: true }).click();
      await focus('Note');
      const note = page.locator('.workflow-node.note').first();
      await note.locator('textarea').fill('Persisted canvas note');
      await page
        .getByRole('combobox', { name: 'Selected node color', exact: true })
        .selectOption('violet');
      await note.getByRole('button', { name: 'Copy node Note', exact: true }).click();
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toContain('Persisted canvas note');
      await note.getByRole('button', { name: 'Lock node', exact: true }).click();
      await expect(note.locator('textarea')).toBeDisabled();
      await expect
        .poll(
          async () =>
            (await api('workspace.snapshot')).workflows
              .find((row: { id: string }) => row.id === workflow.id)
              .graph.nodes.find((row: { kind: string }) => row.kind === 'note')?.locked,
        )
        .toBe(true);
      await page
        .getByRole('button', { name: 'Active · automatic triggers on', exact: true })
        .click();
      await expect(
        page.getByRole('button', { name: 'Paused · automatic triggers off', exact: true }),
      ).toHaveAttribute('aria-pressed', 'false');
      await focus('Output step');
      await expect(
        page
          .locator('[data-node-id=output]')
          .getByRole('button', { name: 'Run step', exact: true }),
      ).toBeDisabled();
      await focus('Worker step');
      const worker = page.locator('[data-node-id=worker]');
      await expect(worker.getByRole('combobox', { name: 'Step agent', exact: true })).toHaveValue(
        agent.id,
      );
      await expect(worker.locator('.workflow-model-chip')).toContainText('fixture-model');
      let fail = true;
      await page.route('**/api/command', async (route) => {
        if (fail && route.request().postDataJSON()?.command === 'workflow.run') {
          fail = false;
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Local step request interruption' }),
          });
        } else await route.continue();
      });
      await worker.getByRole('button', { name: 'Run step', exact: true }).click();
      await expect(page.locator('.toast')).toContainText('Local step request interruption');
      await worker.getByRole('button', { name: 'Run step', exact: true }).click();
      await expect(worker.locator('.node-result')).toContainText('queued');
      await worker.getByRole('button', { name: 'Stop run', exact: true }).click();
      await expect(worker.locator('.node-result')).toContainText('stopped');
      let state = await api('workspace.snapshot');
      const stopped = state.runs.find(
        (row: { workflowId: string }) => row.workflowId === workflow.id,
      );
      expect(stopped.status).toBe('stopped');
      expect(
        state.deliveries.find((row: { id: string }) => row.id === stopped.steps[0].deliveryId)
          .status,
      ).toBe('stopped');
      release();
      await expect
        .poll(
          async () =>
            (await api('workspace.snapshot')).deliveries.find(
              (row: { id: string }) => row.id === busy.id,
            )?.status,
        )
        .toBe('complete');
      await worker.getByRole('button', { name: 'Run step', exact: true }).click();
      await expect(worker.locator('.node-result').first()).toContainText('done');
      await worker.locator('.node-result summary').click();
      await expect(worker).toContainText('Verified step result');
      await worker.getByRole('button', { name: 'Copy result', exact: true }).click();
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe('Verified step result');
      await expect(page.locator('.workflow-runs')).toHaveCount(0);
      await focus('Output step');
      const output = page.locator('[data-node-id=output]');
      await expect(
        output.getByRole('combobox', { name: 'Output destination', exact: true }),
      ).toHaveValue('notification');
      await output.getByRole('button', { name: 'Run step', exact: true }).click();
      await expect(page.locator('.toast')).toContainText('Receipt: Verified step result');
      await expect(output.locator('.node-result').first()).toContainText('done');
      await expect(page.locator('.workflow-runs')).toHaveCount(0);
      await page.reload();
      await page
        .getByRole('navigation', { name: 'Pages', exact: true })
        .getByRole('button', { name: 'Workflows', exact: true })
        .click();
      await expect(
        page.getByRole('button', { name: 'Paused · automatic triggers off', exact: true }),
      ).toBeVisible();
      await focus('Note');
      await expect(note.locator('textarea')).toHaveValue('Persisted canvas note');
      await expect(note.locator('textarea')).toBeDisabled();
      await expect(note).toHaveAttribute('data-node-color', 'violet');
      await page.getByRole('searchbox', { name: 'Search canvas nodes', exact: true }).fill('Note');
      await expect(page.locator('.node-toolbar')).toHaveCount(0);
      expect((await auditPage(page)).findings).toEqual([]);
      await page.getByRole('searchbox', { name: 'Search canvas nodes', exact: true }).fill('');
      expect((await auditPage(page)).findings).toEqual([]);
      state = await api('workspace.snapshot');
      expect(
        state.runs.filter((row: { targetNodeId?: string }) => row.targetNodeId === 'output')[0]
          .steps[0].output,
      ).toBe('Verified step result');
      expect(
        state.runs.filter((row: { workflowId: string }) => row.workflowId === workflow.id),
      ).toHaveLength(3);
      expect(errors).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath('canvas.png') });
      const conditional = await api('workflow.create', {
        name: 'Conditional canvas',
        graph: {
          nodes: [
            { id: 'seed', kind: 'prompt', name: 'Seed', x: 0, y: 0, text: 'Branch context' },
            {
              id: 'choice',
              kind: 'condition',
              name: 'Choice',
              x: 300,
              y: 0,
              text: '',
              check: 'not-empty',
            },
            {
              id: 'join',
              kind: 'output',
              name: 'Branch join',
              x: 600,
              y: 0,
              text: '',
              outputMode: 'result',
            },
          ],
          edges: [
            { id: 'a', from: 'seed', to: 'choice', type: 'text' },
            { id: 'yes', from: 'choice', to: 'join', type: 'text', branch: 'yes' },
            { id: 'no', from: 'choice', to: 'join', type: 'text', branch: 'no' },
          ],
        },
      });
      await page
        .getByRole('combobox', { name: 'Open workflow', exact: true })
        .selectOption(conditional.id);
      await page.getByRole('button', { name: 'Run workflow', exact: true }).click();
      await expect
        .poll(
          async () =>
            (await api('workspace.snapshot')).runs.find(
              (row: { workflowId: string }) => row.workflowId === conditional.id,
            )?.status,
        )
        .toBe('done');
      await page.getByRole('button', { name: 'Close run history', exact: true }).click();
      await focus('Branch join');
      const join = page.locator('[data-node-id=join]');
      await expect(join.getByRole('button', { name: 'Run step', exact: true })).toBeEnabled();
      await join.getByRole('button', { name: 'Run step', exact: true }).click();
      await expect
        .poll(
          async () =>
            (await api('workspace.snapshot')).runs.filter(
              (row: { workflowId: string; status: string }) =>
                row.workflowId === conditional.id && row.status === 'done',
            ).length,
        )
        .toBe(2);
      await join.locator('.node-result summary').click();
      await expect(join.locator('.node-result p')).toHaveText('Branch context');
      await page.screenshot({ path: testInfo.outputPath('conditional-join.png') });
    } finally {
      release();
      try {
        await context.close();
      } finally {
        host.close();
        fixture.closeAllConnections();
        await new Promise<void>((resolve) => fixture.close(() => resolve()));
      }
    }
  });
