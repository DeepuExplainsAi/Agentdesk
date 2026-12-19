import { fixtureLogin } from '../../scripts/audit/auth';
import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
let agentId = '';
test.beforeEach(async ({ page, request }) => {
  await fixtureLogin(request);
  await fixtureLogin(page.context().request);
});
async function api(request: APIRequestContext, command: string, input: unknown = {}) {
  const session = await fixtureLogin(request);
  const r = await request.post('/api/command', {
    data: { command, input },
    headers: { 'X-CSRF-Token': session.csrf },
  });
  const body = await r.json();
  expect(r.ok(), body.error).toBeTruthy();
  return body.result;
}
async function pageNav(page: Page, name: string) {
  if (name === 'Memories')
    await page.getByRole('button', { name: 'More pages', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Pages' })
    .getByRole('button', { name, exact: true })
    .click();
}
test.describe.configure({ mode: 'serial' });
test('empty workspace, agent creation, streamed replies and persistence', async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Build your AI team.' })).toBeVisible();
  await page.screenshot({ path: 'artifacts/01-workspace.png' });
  await page.getByRole('button', { name: 'Use free models' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Ava');
  await page
    .getByLabel('What should this agent help with?', { exact: true })
    .fill('Projects & planning');
  await page.getByRole('button', { name: 'Create agent', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Ava', exact: false }).first()).toBeVisible();
  agentId = (await api(request, 'workspace.snapshot')).agents[0].id;
  await page
    .getByRole('textbox', { name: 'Message Ava', exact: true })
    .fill('Help me make a plan for a thoughtful product launch.');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.locator('.message.assistant.complete')).toHaveCount(1, { timeout: 15000 });
  await expect(page.locator('.message.assistant.complete')).toContainText('Offline demo');
  await page.screenshot({ path: 'artifacts/02-conversation.png' });
  await page.reload();
  await expect(page.locator('.message.user')).toContainText('thoughtful product launch');
  expect(errors).toEqual([]);
});
test('queue hold and edit, stop and pin a message', async ({ page, request }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Ava', exact: true }).click();
  const first = await api(request, 'message.send', {
    agentId,
    clientMessageId: crypto.randomUUID(),
    text: 'Make a detailed project plan.',
  });
  const second = await api(request, 'message.send', {
    agentId,
    clientMessageId: crypto.randomUUID(),
    text: 'A queued follow-up',
  });
  await api(request, 'queue.update', { id: second.id, hold: true });
  await expect(page.locator('.queue-item')).toHaveCount(1);
  await page.getByRole('button', { name: 'Edit queued message', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Edit queued message', exact: true })
    .fill('Edited follow-up');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await api(request, 'message.send', {
    agentId,
    clientMessageId: crypto.randomUUID(),
    text: 'A new plan to stop explicitly.',
  });
  await page.getByRole('button', { name: 'Stop agent', exact: true }).click({ force: true });
  await expect(page.locator('.message.stopped').first()).toBeVisible();
  await expect
    .poll(
      async () => {
        const s = await api(request, 'workspace.snapshot');
        return ['complete', 'stopped'].includes(
          s.deliveries.find((d: any) => d.id === second.id)?.status,
        );
      },
      { timeout: 15000 },
    )
    .toBe(true);
  await page.locator('.message.assistant.complete').first().hover();
  await page.getByRole('button', { name: 'Pin message', exact: true }).first().click();
  await page.getByRole('button', { name: 'Pinned messages', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'Pinned messages', exact: true }).locator('.pin-entry'),
  ).toHaveCount(1);
  await expect(page.locator('.message').first()).toBeVisible();
});
test('channel creation and isolated thread navigation', async ({ page, request }) => {
  const other = await api(request, 'agent.create', { name: 'Atlas', title: 'Research' });
  await page.goto('/');
  await page.getByRole('button', { name: 'New chat', exact: true }).click();
  await page.getByRole('button', { name: 'New channel', exact: true }).first().click();
  await page.getByLabel('Channel name').fill('launch-room');
  await page.getByLabel('Purpose', { exact: true }).fill('A thoughtful place to plan');
  await page.locator('.member-picker input[type=checkbox]').first().check();
  await page.locator('.member-picker input[type=checkbox]').nth(1).check();
  await page.getByRole('button', { name: 'Create channel', exact: true }).click();
  await expect(page.locator('.agent-title')).toContainText('launch-room');
  await page.getByRole('button', { name: 'Open Ava', exact: true }).click();
  await page.getByRole('button', { name: 'New thread', exact: true }).click();
  await expect(page.locator('.thread-strip button.active')).toContainText('New thread');
  await page
    .getByRole('textbox', { name: 'Message Ava', exact: true })
    .fill('Hello in a separate thread');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.locator('.message.assistant.complete')).toHaveCount(1, { timeout: 15000 });
  await page.getByRole('button', { name: 'Main chat', exact: true }).click();
  await expect(
    page.locator('.message.user').filter({ hasText: 'Hello in a separate thread' }),
  ).toHaveCount(0);
  await pageNav(page, 'Threads');
  await expect(page.getByRole('heading', { name: /Hand off the work/ })).toBeVisible();
});
test('knowledge, routine and encrypted vault forms', async ({ page, request }) => {
  await page.goto('/');
  await pageNav(page, 'Memories');
  await page.getByRole('button', { name: 'Add memory', exact: true }).click();
  await page.getByLabel('Remember this').fill('Prefer concise plans with a clear next step.');
  await page.getByRole('button', { name: 'Save memory', exact: true }).click();
  await expect(page.locator('.memory-card')).toContainText('concise plans');
  await pageNav(page, 'Schedule');
  await page.getByRole('button', { name: 'New routine', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('Morning clarity');
  await page.getByLabel('What should they do?').fill('Review priorities and draft a brief.');
  await page.getByRole('button', { name: 'Create routine', exact: true }).click();
  await expect(page.locator('.routine-list')).toContainText('Morning clarity');
  await page.screenshot({ path: 'artifacts/03-schedule.png' });
  await page.getByRole('button', { name: 'More pages', exact: true }).click();
  await page.getByRole('button', { name: 'Vault', exact: true }).click();
  await page.getByRole('button', { name: 'Add item', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('Test login');
  await page.getByLabel('Password', { exact: true }).fill('never-in-a-snapshot');
  await page.getByRole('button', { name: 'Save securely', exact: true }).click();
  await expect(page.getByText('Test login', { exact: true })).toBeVisible();
  const s = await api(request, 'workspace.snapshot');
  expect(JSON.stringify(s)).not.toContain('never-in-a-snapshot');
});
test('workflow starter, actual model run, approval and versions', async ({ page, request }) => {
  await page.goto('/');
  await pageNav(page, 'Workflows');
  await page.getByRole('button', { name: 'Create a workflow', exact: true }).click();
  await page.getByRole('button', { name: 'Use a starter flow', exact: true }).click();
  await expect(page.locator('.workflow-node')).toHaveCount(4);
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Run workflow', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Approve workflow step', exact: true }),
  ).toBeVisible({ timeout: 15000 });
  await page.screenshot({ path: 'artifacts/04-workflow.png' });
  await page.getByRole('button', { name: 'Approve workflow step', exact: true }).click();
  await expect(page.locator('.run-card>header .badge')).toHaveText('done');
  await page.getByRole('button', { name: 'Version history', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'A little history' })).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
});
test('marketplace install, settings persistence and page smoke checks', async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await pageNav(page, 'Marketplace');
  await expect(page.getByRole('heading', { name: 'Apps', exact: true })).toBeVisible();
  await page.screenshot({ path: 'artifacts/05-marketplace.png' });
  await page
    .locator('.marketplace-tabs')
    .getByRole('button', { name: 'Agents', exact: false })
    .click();
  await page
    .locator('.market-agent-list')
    .getByRole('button', { name: 'Add agent', exact: true })
    .first()
    .click();
  await expect(
    page
      .locator('.market-agent-list')
      .getByRole('button', { name: 'Open chat', exact: true })
      .first(),
  ).toBeVisible();
  await pageNav(page, 'Providers');
  await expect(page.getByRole('heading', { name: 'Providers', exact: true })).toBeVisible();
  await page.screenshot({ path: 'artifacts/06-providers.png' });
  await pageNav(page, 'Library');
  await pageNav(page, 'Usage');
  await expect(page.getByRole('heading', { name: 'No cost estimate', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Profile', exact: true }).click();
  await page.getByLabel('Your name', { exact: true }).fill('Deepu');
  await page.getByLabel('Workspace name', { exact: true }).click();
  await expect
    .poll(async () => (await api(request, 'workspace.snapshot')).settings.profileName)
    .toBe('Deepu');
  await page.getByRole('button', { name: 'Appearance', exact: true }).click();
  await page.getByRole('combobox', { name: 'Your bubbles', exact: true }).selectOption('Tint');
  await page.screenshot({ path: 'artifacts/07-settings.png' });
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  expect(errors).toEqual([]);
});
test('real Chromium pane and narrow-screen navigation', async ({ page, request }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Ava', exact: true }).click();
  await page.getByRole('button', { name: 'Open side panel', exact: true }).click();
  await page.getByRole('button', { name: 'Open Browser', exact: true }).click();
  await page.getByRole('button', { name: 'Open playground', exact: true }).click();
  await expect(
    page.getByRole('img', { name: 'Live Chromium page screenshot. Click to interact.' }),
  ).toBeVisible({ timeout: 20000 });
  await page.getByRole('button', { name: 'Take over', exact: true }).click();
  await expect(page.getByText('You control this page', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('textbox', { name: 'Type on browser page', exact: true }),
  ).toBeEnabled();
  await page.screenshot({ path: 'artifacts/08-browser.png' });
  await page.getByRole('button', { name: 'Close side panel', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Search chats', exact: true })).toBeVisible();
  await page.locator('.agent-hit').filter({ hasText: 'Atlas' }).click();
  await expect(page.getByRole('textbox', { name: 'Message Atlas', exact: true })).toBeVisible();
  await page.screenshot({ path: 'artifacts/09-mobile.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
test('accessibility audit of workspace and settings', async ({ page }) => {
  await page.goto('/');
  await pageNav(page, 'Providers');
  let results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(
    results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(
    results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
});

test('HTTP command boundary rejects unauthenticated, cross-origin and malformed requests', async ({
  playwright,
}) => {
  const context = await playwright.request.newContext({ baseURL: 'http://127.0.0.1:3002' });
  try {
    let r = await context.post('/api/command', { data: { command: 'workspace.snapshot' } });
    expect(r.status()).toBe(401);
    const session = await fixtureLogin(context);
    const csrf = { 'X-CSRF-Token': session.csrf, Origin: 'http://127.0.0.1:3002' };
    r = await context.post('/api/command', {
      headers: { ...csrf, Origin: 'https://untrusted.example' },
      data: { command: 'workspace.snapshot' },
    });
    expect(r.status()).toBe(403);
    r = await context.post('/api/command', {
      headers: { ...csrf, Host: 'untrusted.example' },
      data: { command: 'workspace.snapshot' },
    });
    expect(r.status()).toBe(403);
    r = await context.post('/api/command', {
      headers: csrf,
      data: { command: 'agent.create', input: { name: '' } },
    });
    expect(r.status()).toBe(400);
  } finally {
    await context.dispose();
  }
});

test('parity regressions: drafts survive refresh, settings trap focus and inline edits autosave', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open Ava', exact: true }).click();
  const composer = page.getByRole('textbox', { name: 'Message Ava', exact: true });
  await composer.fill('Preserve this unsent draft');
  await api(request, 'agent.update', { id: agentId, title: 'Updated externally' });
  await expect(page.locator('.agent-title')).toContainText('Updated externally');
  await expect(composer).toHaveValue('Preserve this unsent draft');
  await page.locator('.agent-title').click();
  await page
    .locator('.editing-agent')
    .getByLabel('Title', { exact: true })
    .fill('Autosaved parity check');
  await expect
    .poll(async () => {
      const s = await api(request, 'workspace.snapshot');
      return s.agents.find((a: any) => a.id === agentId)?.title;
    })
    .toBe('Autosaved parity check');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  await expect(
    settings.getByRole('button', { name: 'Back to workspace', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(settings.getByLabel('Import workspace backup', { exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    settings.getByRole('button', { name: 'Back to workspace', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(settings).toHaveCount(0);
});

test('round two boundaries: original avatars, real local activity and no hosted checkout', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByText('Your agents, in Chrome', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add to Chrome' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Open Ava', exact: true }).click();
  await page.locator('.agent-title').click();
  await page.getByRole('button', { name: 'Change avatar', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Avatar shape \d+$/ })).toHaveCount(12);
  await page.getByRole('button', { name: 'Avatar shape 12', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Avatar shape 12', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Workspace settings', exact: true }).click();
  const menu = page.locator('.server-menu');
  await expect(menu).toContainText('Unavailable');
  await menu.getByRole('button', { name: 'Server settings', exact: true }).click();
  await expect(page.locator('.settings-nav-title')).toContainText('Local');
  await expect(page.getByRole('button', { name: 'Your settings', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.locator('.settings-nav-title')).toHaveText('Your settings');
  await page.getByRole('button', { name: 'Profile', exact: true }).click();
  await expect(page.getByText('Local message records only', { exact: false })).toBeVisible();
  await expect(page.locator('.profile-stats')).toContainText('Tokens');
  await expect(page.locator('.profile-stats')).not.toContainText(/coming[ -]soon/i);
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await page.getByRole('button', { name: 'Workspace settings', exact: true }).click();
  await menu.getByRole('button', { name: 'Add a server', exact: true }).click();
  await page.getByRole('button', { name: 'Add a server · Coming soon', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Create a server · Coming soon', exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole('dialog')).toContainText('No payment will be requested');
});

test('round three mock walkthrough: queue, model, reusable context and routine execution', async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  let reviewId = '';
  const send = async (text: string) => {
    await page.getByRole('textbox', { name: 'Message Round Three QA', exact: true }).fill(text);
    await page.getByRole('button', { name: /^(Send|Queue) message$/ }).click();
  };
  await test.step('create an agent through the form', async () => {
    await page.goto('/');
    // The onboarding DOM can briefly exist while the authenticated snapshot loads.
    // The sidebar creation action is available in both empty and populated states.
    await page.getByRole('button', { name: 'New chat', exact: true }).click();
    await page.getByRole('button', { name: /^New agent/ }).click();
    await page.getByLabel('Name', { exact: true }).fill('Round Three QA');
    await page.getByRole('button', { name: 'Create agent', exact: true }).click();
    await expect(
      page.getByRole('textbox', { name: 'Message Round Three QA', exact: true }),
    ).toBeVisible();
    reviewId = (await api(request, 'workspace.snapshot')).agents.find(
      (a: any) => a.name === 'Round Three QA',
    ).id;
  });
  await test.step('send, queue two while busy, edit one, and stop the running turn', async () => {
    await send(
      'Create a detailed project plan for reviewing a local workspace, with launch steps and clear priorities.',
    );
    await expect(page.locator('.message.assistant.streaming')).toHaveCount(1);
    await send('First queued review');
    await send('Second queued review');
    await expect(page.locator('.queue-item')).toHaveCount(2);
    const queued = page.locator('.queue-item').filter({ hasText: 'Second queued review' });
    await queued.getByRole('button', { name: 'Edit queued message', exact: true }).click();
    await page
      .getByRole('textbox', { name: 'Edit queued message', exact: true })
      .fill('Edited queued review');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('.queue-item')).toContainText([
      'First queued review',
      'Edited queued review',
    ]);
    await page.getByRole('button', { name: 'Stop agent', exact: true }).click();
    await expect(page.locator('.message.stopped')).toHaveCount(1);
    await expect
      .poll(
        async () => {
          const s = await api(request, 'workspace.snapshot');
          return s.deliveries.filter(
            (d: any) => d.agentId === reviewId && ['queued', 'held', 'running'].includes(d.status),
          ).length;
        },
        { timeout: 20000 },
      )
      .toBe(0);
    const s = await api(request, 'workspace.snapshot');
    expect(
      s.deliveries.some(
        (d: any) =>
          d.agentId === reviewId && d.text === 'Edited queued review' && d.status === 'complete',
      ),
    ).toBe(true);
  });
  await test.step('switch the mock model using the provider/model popover', async () => {
    await page.getByRole('button', { name: 'Choose model', exact: true }).click();
    await page.getByRole('button', { name: 'demo-concise', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Choose model', exact: true })).toContainText(
      'demo-concise',
    );
    await send('Hello from the new model mode');
    await expect(page.locator('.message.assistant.complete').last()).toContainText('Concise mode', {
      timeout: 15000,
    });
  });
  await test.step('create and assign a skill', async () => {
    await pageNav(page, 'Library');
    await page
      .getByRole('navigation', { name: 'Library sections' })
      .getByRole('button', { name: 'Skills', exact: true })
      .click();
    await page.getByRole('button', { name: 'Create skill', exact: true }).click();
    await page.getByLabel('Skill name', { exact: true }).fill('round-three-review');
    await page.getByLabel('Description', { exact: true }).fill('Review local QA context');
    await page
      .getByLabel('Instructions (Markdown)', { exact: true })
      .fill('Use checklist marker ORCHID for this local review.');
    await page.getByRole('checkbox', { name: 'Round Three QA', exact: true }).check();
    await page.getByRole('button', { name: 'Save skill', exact: true }).click();
    await expect(page.getByText('round-three-review', { exact: true })).toBeVisible();
  });
  await test.step('create and use a memory and assigned skill in actual mock input', async () => {
    await pageNav(page, 'Memories');
    await page.getByRole('button', { name: 'Add memory', exact: true }).click();
    await page.getByLabel('Remember this', { exact: true }).fill('Local review code is MARIGOLD.');
    await page.getByLabel('For this teammate', { exact: true }).selectOption(reviewId);
    await page.getByRole('button', { name: 'Save memory', exact: true }).click();
    await pageNav(page, 'Agents');
    await page.getByRole('button', { name: 'Open Round Three QA', exact: true }).click();
    await send('Inspect saved memory and skill context');
    await expect(page.locator('.message.assistant.complete').last()).toContainText('MARIGOLD', {
      timeout: 15000,
    });
    await expect(page.locator('.message.assistant.complete').last()).toContainText('ORCHID');
    await expect(page.locator('.message.assistant.complete').last()).toContainText(
      'Deterministic local context inspection',
    );
    await page.screenshot({ path: 'artifacts/parity-round3/qa-mock-context.png' });
  });
  await test.step('create and run a routine, verifying its actual delivery', async () => {
    await pageNav(page, 'Schedule');
    await page.getByRole('button', { name: 'New routine', exact: true }).click();
    await page.getByLabel('Name', { exact: true }).fill('Round three context check');
    await page.getByLabel('Teammate', { exact: true }).selectOption(reviewId);
    await page
      .getByLabel('What should they do?', { exact: true })
      .fill('Inspect memory and skill context for the routine');
    await page.getByRole('button', { name: 'Create routine', exact: true }).click();
    await page
      .getByRole('button', { name: 'Run Round three context check now', exact: true })
      .click();
    await expect
      .poll(
        async () => {
          const s = await api(request, 'workspace.snapshot');
          return s.deliveries.some(
            (d: any) =>
              d.agentId === reviewId &&
              d.text === 'Inspect memory and skill context for the routine' &&
              d.status === 'complete',
          );
        },
        { timeout: 15000 },
      )
      .toBe(true);
    const s = await api(request, 'workspace.snapshot');
    expect(
      s.routines.find((r: any) => r.name === 'Round three context check').lastRun,
    ).toBeGreaterThan(0);
  });
  await test.step('expanded browser returns to chat without losing its page', async () => {
    await pageNav(page, 'Agents');
    await page.getByRole('button', { name: 'Open Round Three QA', exact: true }).click();
    await page.getByRole('button', { name: 'Open side panel', exact: true }).click();
    await page.getByRole('button', { name: 'Open Browser', exact: true }).click();
    await page.getByRole('button', { name: 'Expand browser', exact: true }).click();
    await expect(page.locator('.browser-expanded')).toHaveCSS('position', 'fixed');
    await page.getByRole('button', { name: 'Back to chat', exact: true }).click();
    await expect(page.locator('.browser-expanded')).toHaveCount(0);
  });
});

test('rejected provider credentials are visible in chat, never replaced by a demo result', async ({
  page,
  request,
}) => {
  const { createServer } = await import('node:http');
  const fixture = createServer((_req, res) => {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end('{"error":"fixture rejection"}');
  });
  await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
  try {
    const port = (fixture.address() as { port: number }).port;
    const provider = await api(request, 'provider.save', {
      name: 'Rejected credential fixture',
      baseUrl: `http://127.0.0.1:${port}/v1`,
      models: ['fixture-model'],
      apiKey: 'test-only-not-a-real-key',
    });
    const agent = await api(request, 'agent.create', {
      name: 'Error boundary QA',
      provider: provider.id,
      model: 'fixture-model',
    });
    await page.goto('/');
    await page.getByRole('button', { name: `Open ${agent.name}`, exact: true }).click();
    await page
      .getByRole('textbox', { name: 'Message Error boundary QA', exact: true })
      .fill('Check error rendering');
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    await expect(page.locator('.message.assistant.error')).toContainText('HTTP 401');
    await expect(page.locator('.message.assistant.error .demo-label')).toHaveCount(0);
    await expect(page.locator('.message.assistant.complete')).toHaveCount(0);
    await page.screenshot({ path: 'artifacts/parity-round3/qa-provider-error.png' });
  } finally {
    await new Promise<void>((resolve, reject) => fixture.close((e) => (e ? reject(e) : resolve())));
  }
});

test('untrusted provider HTML and markdown are inert text, not executable model output', async ({
  page,
  request,
}) => {
  const { createServer } = await import('node:http');
  const malicious =
    '<img src=x onerror="window.__modelXss=1"><script>window.__modelXss=1</script> [open](javascript:alert(1)) **plain emphasis**';
  const fixture = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: malicious } }] }));
  });
  await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
  try {
    const p = await api(request, 'provider.save', {
      name: 'Inert model output fixture',
      baseUrl: `http://127.0.0.1:${(fixture.address() as any).port}/v1`,
      models: ['fixture'],
      apiKey: 'test-only',
    });
    const a = await api(request, 'agent.create', {
      name: 'XSS boundary QA',
      provider: p.id,
      model: 'fixture',
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Open ' + a.name, exact: true }).click();
    await page
      .getByRole('textbox', { name: 'Message ' + a.name, exact: true })
      .fill('Render safely');
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    const message = page.locator('.message.assistant.complete').last();
    await expect(message).toContainText('<img src=x');
    await expect(message.locator('img,script,a')).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__modelXss)).toBeUndefined();
    await page.screenshot({ path: 'artifacts/parity-round4/security-inert-model-output.png' });
  } finally {
    await new Promise<void>((resolve) => fixture.close(() => resolve()));
  }
});

test('Skills preserves agent settings; billing stays unavailable and CRM uses real local data', async ({
  page,
  request,
}) => {
  const a = await api(request, 'agent.create', {
    name: 'Round Four Visual QA',
    provider: 'demo',
    model: 'demo-v1',
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open ' + a.name, exact: true }).click();
  await page.locator('.agent-title').click();
  await page
    .locator('.editing-agent details.agent-collection')
    .filter({ has: page.locator('summary').filter({ hasText: /^Skills\s/ }) })
    .locator('summary')
    .click();
  await page.locator('.editing-agent').getByRole('button', { name: 'Skills', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Skills', exact: true })).toBeVisible();
  await expect(page.locator('.editing-agent')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Skills', exact: true })).toHaveCount(0);
  await expect(page.locator('.editing-agent')).toBeVisible();
  await page.locator('.editing-agent .editor-title button').click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Billing', exact: true }).click();
  await expect(page.getByText('Balance unavailable', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Invitations', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Invite by link', exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Create invitation link', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Back to workspace', exact: true }).click();
  await page.getByRole('button', { name: 'More pages', exact: true }).click();
  await pageNav(page, 'CRM');
  const customers = await api(request, 'customer.list');
  await expect(
    page.getByText(`${customers.length} local customers`, { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'New customer', exact: true }).click();
  await page.getByLabel('Customer name', { exact: true }).fill('Explicit browser-created customer');
  await page.getByRole('button', { name: 'Save customer', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Edit Explicit browser-created customer', exact: true }),
  ).toBeVisible();
  expect((await api(request, 'customer.list')).length).toBe(customers.length + 1);
});
