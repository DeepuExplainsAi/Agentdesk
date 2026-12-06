import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { auditPage } from '../../scripts/audit/geometry';

for (const width of [1440, 1024, 390]) {
  test(`persisted questions: create, keys, failed save, retry, custom answer and skip at ${width}`, async ({
    browser,
  }) => {
    const host = await auditServer('questions-ui');
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      extraHTTPHeaders: { Origin: host.base },
    });
    try {
      const session = await fixtureLogin(context.request, host.base);
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      await page.getByLabel('Name', { exact: true }).fill('Question teammate');
      await page
        .getByLabel('What should this agent help with?', { exact: true })
        .fill('Plan thoughtful local work');
      await page.getByRole('button', { name: 'Create agent', exact: true }).click();
      const card = page.locator('.question-card');
      await expect(card.getByRole('heading')).toHaveText('Question teammate needs you');
      await expect(card.getByRole('status')).toContainText('Waiting for your answer');
      await expect(card.locator('input[type=radio]')).toHaveCount(3);
      await expect(card.getByRole('button', { name: 'Done', exact: true })).toBeDisabled();
      const composer = page.getByRole('textbox', {
        name: 'Message Question teammate',
        exact: true,
      });
      await composer.fill('1 is ordinary draft text');
      await composer.press('2');
      await expect(card.locator('input[type=radio]:checked')).toHaveCount(0);
      await composer.fill('');
      await composer.press('1');
      await expect(card.locator('input[type=radio]').first()).toBeFocused();
      await expect(card.locator('input[type=radio]').first()).toBeChecked();
      let fail = true;
      await page.route('**/api/command', async (route) => {
        if (route.request().postDataJSON()?.command !== 'question.answer' || !fail)
          return route.continue();
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Question fixture unavailable' }),
        });
      });
      await card.getByRole('button', { name: 'Done', exact: true }).click();
      await expect(card.getByRole('alert')).toHaveText('Question fixture unavailable');
      await expect(card.locator('input[type=radio]').first()).toBeChecked();
      mkdirSync('artifacts/round16/questions', { recursive: true });
      await page.screenshot({
        path: `artifacts/round16/questions/${width}-failed-save.png`,
        fullPage: true,
      });
      fail = false;
      await card.getByRole('button', { name: 'Done', exact: true }).click();
      await expect(card).toHaveCount(0);
      await page.getByRole('button', { name: /^Questions \(0\)$/ }).click();
      await expect(card).toContainText('Answered: Plan my next task');
      await page.reload();
      await page.getByRole('button', { name: /^Questions \(0\)$/ }).click();
      await expect(card).toContainText('Answered: Plan my next task');
      const call = async (command: string, input: unknown = {}) => {
        const response = await context.request.post(host.base + '/api/command', {
          headers: { 'X-CSRF-Token': session.csrf },
          data: { command, input },
        });
        expect(response.ok(), await response.text()).toBe(true);
        return (await response.json()).result;
      };
      let state = await call('workspace.snapshot');
      expect(state.questions).toHaveLength(1);
      expect(state.deliveries).toHaveLength(1);
      expect(
        state.messages.filter(
          (m: { role: string; text: string }) =>
            m.role === 'user' && m.text === 'Plan my next task',
        ),
      ).toHaveLength(1);
      const second = await call('agent.create', { name: 'Custom teammate' });
      const sidebar = page.locator('aside.sidebar');
      const showSidebar = async () => {
        if (!(await sidebar.isVisible()))
          await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
      };
      await showSidebar();
      await sidebar.getByRole('button', { name: /^Needs you/ }).click();
      await expect(
        sidebar.getByRole('button', { name: 'Open Question teammate', exact: true }),
      ).toHaveCount(0);
      await sidebar.getByRole('button', { name: 'Open Custom teammate', exact: true }).click();
      await expect(card).toContainText('Custom teammate needs you');
      await card.getByLabel('Something else', { exact: true }).fill('Compare two local designs');
      await call('agent.update', { id: second.id, title: 'A refreshed teammate' });
      await expect(card.getByLabel('Something else', { exact: true })).toHaveValue(
        'Compare two local designs',
      );
      await card.getByRole('button', { name: 'Done', exact: true }).click();
      await expect(card).toHaveCount(0);
      await page.getByRole('button', { name: /^Questions \(0\)$/ }).click();
      await expect(card).toContainText('Answered: Compare two local designs');
      const third = await call('agent.create', { name: 'Skip teammate' });
      await showSidebar();
      await sidebar.getByRole('button', { name: 'Open Skip teammate', exact: true }).click();
      await card.getByRole('button', { name: 'Skip', exact: true }).click();
      await expect(card).toHaveCount(0);
      await page.getByRole('button', { name: /^Questions \(0\)$/ }).click();
      await expect(card).toContainText('Skipped');
      await showSidebar();
      await expect(
        sidebar.getByRole('button', { name: 'Clear filters', exact: true }),
      ).toBeVisible();
      await sidebar.getByRole('button', { name: 'Clear filters', exact: true }).click();
      await expect(
        sidebar.getByRole('button', { name: 'Open Question teammate', exact: true }),
      ).toBeVisible();
      state = await call('workspace.snapshot');
      expect(
        state.questions.find((q: { agentId: string }) => q.agentId === second.id),
      ).toMatchObject({ status: 'answered', answer: 'Compare two local designs' });
      expect(
        state.questions.find((q: { agentId: string }) => q.agentId === third.id),
      ).toMatchObject({ status: 'skipped' });
      await page.mouse.move(0, 0);
      expect((await auditPage(page)).findings).toEqual([]);
      await page.screenshot({
        path: `artifacts/round16/questions/${width}-resolved.png`,
        fullPage: true,
      });
      expect(errors).toEqual([]);
    } finally {
      await context.close();
      host.close();
    }
  });
}

test('view-only member sees the persisted question but cannot answer or activate keyboard choices', async ({
  browser,
}) => {
  const host = await auditServer('question-viewer');
  const owner = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  const viewer = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const session = await fixtureLogin(owner.request, host.base);
    const create = await owner.request.post(host.base + '/api/command', {
      headers: { 'X-CSRF-Token': session.csrf },
      data: { command: 'agent.create', input: { name: 'Shared question' } },
    });
    expect(create.ok()).toBe(true);
    const agent = (await create.json()).result;
    const invite = await owner.request.post(host.base + '/api/team/invite', {
      headers: { 'X-CSRF-Token': session.csrf },
      data: {
        email: 'question-viewer@example.test',
        role: 'member',
        agentIds: [],
        agentAccess: { [agent.id]: 'view' },
      },
    });
    expect(invite.ok()).toBe(true);
    const accept = await viewer.request.post(host.base + '/api/auth/accept', {
      data: {
        email: 'question-viewer@example.test',
        password: 'Local-question-viewer-fixture-782!',
        token: (await invite.json()).result.token,
      },
    });
    expect(accept.ok()).toBe(true);
    const viewerSession = await accept.json();
    const page = await viewer.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await expect(page.locator('.question-card')).toBeVisible();
    await expect(page.locator('.question-card input[type=radio]').first()).toBeDisabled();
    await expect(page.locator('.question-card button', { hasText: 'Done' })).toBeDisabled();
    const composer = page.getByRole('textbox', { name: 'Message Shared question', exact: true });
    await composer.press('1');
    await expect(composer).toHaveValue('1');
    await expect(page.locator('.question-card input:checked')).toHaveCount(0);
    const state = await viewer.request.post(host.base + '/api/command', {
      headers: { 'X-CSRF-Token': viewerSession.csrf },
      data: { command: 'workspace.snapshot', input: {} },
    });
    const question = (await state.json()).result.questions[0];
    const denied = await viewer.request.post(host.base + '/api/command', {
      headers: { 'X-CSRF-Token': viewerSession.csrf },
      data: { command: 'question.answer', input: { id: question.id, option: 0 } },
    });
    expect(denied.status()).toBe(403);
    await page.reload();
    await expect(page.locator('.question-card')).toBeVisible();
  } finally {
    await owner.close();
    await viewer.close();
    host.close();
  }
});
