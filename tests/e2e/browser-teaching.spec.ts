import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { auditPage } from '../../scripts/audit/geometry';

for (const width of [1440, 1024, 390])
  test(`owner records, reviews, teaches in chat and replays with new input at ${width}`, async ({
    browser,
  }, testInfo) => {
    let lessonId = '',
      tabId = '',
      skillId = '',
      challenge = false;
    const calls: string[] = [];
    const fixture = createServer(async (req, res) => {
      if (req.method !== 'POST') {
        res.setHeader('Content-Type', 'text/html');
        res.end(
          `<!doctype html><title>Local teaching page</title><style>body{font:20px sans-serif}input{position:absolute;left:20px;top:60px;width:400px;height:40px}button{position:absolute;left:20px;top:120px}p{position:absolute;left:20px;top:180px}</style>${challenge ? '<h1>Verify you are human</h1><button type="button" style="left:520px;top:20px" onclick="document.querySelector(\'h1\').remove();this.remove()">Solve local fixture</button>' : ''}<form onsubmit="event.preventDefault();document.querySelector('p').textContent='Actual result: '+document.querySelector('input').value"><input id="query" aria-label="Query"><button>Search</button><p></p></form>`,
        );
        return;
      }
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw),
        last = body.messages.at(-1),
        user = [...body.messages].reverse().find((row: any) => row.role === 'user')?.content || '';
      const learn = user === 'Learn this as a skill';
      const name = learn ? 'browser_learn_skill' : 'browser_replay_skill';
      const args = learn
        ? { tabId, lessonId, name: 'reviewed-search', description: 'A reviewed local search' }
        : { tabId, skillId, values: { input: 'different keywords' } };
      const delta =
        last.role === 'tool'
          ? {
              content:
                (JSON.parse(last.content)?.error
                  ? 'Replay refused: '
                  : learn
                    ? 'Learned the reviewed search. Skill saved: '
                    : 'Actual replay result: ') + last.content,
            }
          : {
              tool_calls: [
                {
                  index: 0,
                  id: 'fixture-' + name,
                  type: 'function',
                  function: { name, arguments: JSON.stringify(args) },
                },
              ],
            };
      if (last.role !== 'tool') calls.push(name);
      res.setHeader('Content-Type', 'text/event-stream');
      res.end('data: ' + JSON.stringify({ choices: [{ delta }] }) + '\n\ndata: [DONE]\n\n');
    });
    await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + (fixture.address() as { port: number }).port;
    const host = await auditServer('teaching-ui', {
      AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1',
      AGENTDESK_AUDIT_LOGIN_ORIGIN: origin,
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
        name: 'Local teaching HTTP fixture',
        baseUrl: origin + '/v1',
        models: ['teacher'],
      });
      const agent = await api('agent.create', {
        name: 'Teacher',
        provider: provider.id,
        model: 'teacher',
      });
      const page = await context.newPage();
      const errors: string[] = [];
      const recipients: string[] = [];
      page.on('request', (request) => {
        if (request.method() !== 'POST' || !request.url().endsWith('/api/command')) return;
        const body = request.postDataJSON();
        if (body.command === 'message.send') recipients.push(body.input.recipientId);
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      if (!(await page.locator('aside.sidebar').isVisible()))
        await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
      await page.getByRole('button', { name: 'Open Teacher', exact: true }).click();
      const tab = await api('browser.open', { agentId: agent.id, url: origin });
      tabId = tab.id;
      await page.getByRole('button', { name: 'Open pages', exact: true }).click();
      const panel = page.locator('.side-panel');
      await expect(
        page
          .locator('.browser-activity')
          .getByRole('button', { name: 'Open pages', exact: true, includeHidden: true }),
      ).toBeDisabled();
      await panel.getByRole('button', { name: 'Expand browser', exact: true }).click();
      await expect(panel.getByRole('button', { name: 'Back to chat', exact: true })).toHaveCount(1);
      await panel.getByRole('button', { name: 'Collapse browser', exact: true }).click();
      await expect(panel).not.toHaveClass(/browser-expanded/);
      await panel.getByRole('button', { name: 'Take over', exact: true }).click();
      await expect(panel.getByRole('button', { name: 'Type on page', exact: true })).toBeDisabled();
      await panel.getByRole('button', { name: 'Teach a task', exact: true }).click();
      let modal = page.getByRole('dialog');
      await modal.getByRole('button', { name: 'Start recording', exact: true }).focus();
      await page.keyboard.press('Enter');
      await expect(modal).toHaveCount(0);
      await expect(panel).toContainText('Teacher records your steps');
      await expect(
        panel.getByRole('timer', { name: 'Recording duration', exact: true }),
      ).toHaveText(/REC 0:0[1-9]/);
      const screen = panel.getByAltText('Live Chromium page screenshot. Click to interact.');
      await expect(screen).toBeVisible();
      const bounds = (await screen.boundingBox())!;
      await screen.click({
        position: { x: (bounds.width * 60) / 1200, y: (bounds.height * 80) / 800 },
      });
      await panel
        .getByRole('textbox', { name: 'Type on browser page', exact: true })
        .fill('first keywords');
      await panel.getByRole('button', { name: 'Type on page', exact: true }).click();
      await panel.getByRole('button', { name: 'Press Enter on page', exact: true }).click();
      await panel.getByRole('button', { name: 'Teach a task', exact: true }).click();
      modal = page.getByRole('dialog');
      await modal.getByRole('button', { name: 'Stop recording', exact: true }).click();
      await expect(
        panel.getByRole('timer', { name: 'Recording duration', exact: true }),
      ).toHaveCount(0);
      const steps = modal.getByRole('textbox', {
        name: 'Reviewed browser steps JSON',
        exact: true,
      });
      await expect(steps).toHaveValue(/first keywords/);
      await modal
        .getByRole('textbox', { name: 'Browser lesson name', exact: true })
        .fill('Reviewed search');
      const recorded = await steps.inputValue();
      await steps.fill('{invalid');
      await modal.getByRole('button', { name: 'Save reviewed lesson', exact: true }).click();
      await expect(modal.getByRole('alert')).toBeVisible();
      expect(await api('browser.lessons', { agentId: agent.id })).toHaveLength(0);
      await steps.fill(recorded);
      await modal.getByRole('button', { name: 'Save reviewed lesson', exact: true }).click();
      await expect(modal.locator('.reviewed-browser-lesson')).toContainText('Reviewed search');
      lessonId = (await api('browser.lessons', { agentId: agent.id }))[0].id;
      await page.keyboard.press('Escape');
      await panel.getByRole('button', { name: 'Return to agent', exact: true }).click();
      const inlineMessage = panel.getByRole('textbox', {
        name: 'Message agent while browsing',
        exact: true,
      });
      await inlineMessage.fill('Learn this as a skill');
      await panel.getByRole('button', { name: 'Send message to agent', exact: true }).click();
      await expect(panel.getByRole('status')).toContainText(
        'Message accepted. Browser stays open.',
      );
      await expect(panel).toBeVisible();
      expect(recipients).toEqual([agent.id]);
      expect((await auditPage(page)).findings).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath(`inline-browser-message-${width}.png`) });
      await panel.getByRole('button', { name: 'Back to chat', exact: true }).click();
      await expect(
        page.getByRole('link', { name: /browser-recording-summary.json/ }),
      ).toBeVisible();
      const composer = page.getByRole('textbox', { name: 'Message Teacher', exact: true });
      await expect(
        page
          .locator('.message-text')
          .filter({ hasText: /Learned the reviewed search. Skill saved:/ }),
      ).toBeVisible();
      const saved = (await api('workspace.snapshot')).skills.find(
        (row: any) => row.name === 'reviewed-search',
      );
      expect(saved.enabled).toBe(true);
      skillId = saved.id;
      await composer.fill('Replay with different keywords');
      await composer.press('Enter');
      await expect(
        page.locator('.message-text').filter({ hasText: /Actual replay result:/ }),
      ).toBeVisible();
      expect(
        (await api('browser.snapshot', { id: tabId })).some(
          (row: any) => row.text === 'Actual result: different keywords',
        ),
      ).toBe(true);
      await page.reload();
      if (!(await page.locator('.conversation').isVisible())) {
        if (!(await page.locator('aside.sidebar').isVisible()))
          await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
        await page.getByRole('button', { name: 'Open Teacher', exact: true }).click();
      }
      await page.getByRole('button', { name: 'Hide', exact: true }).click();
      await expect(page.locator('.browser-activity')).not.toContainText('Teacher opened');
      await page.getByRole('button', { name: 'Open pages', exact: true }).click();
      await panel.getByRole('button', { name: 'Teach a task', exact: true }).click();
      modal = page.getByRole('dialog');
      const lesson = modal.locator('.reviewed-browser-lesson');
      await expect(lesson).toContainText('Reviewed search');
      await lesson.getByRole('button', { name: 'Edit steps Reviewed search', exact: true }).click();
      await expect(
        modal.getByRole('textbox', { name: 'Reviewed browser steps JSON', exact: true }),
      ).toHaveValue(recorded);
      await lesson
        .getByRole('textbox', { name: 'Input: input', exact: true })
        .fill('manual new keywords');
      await lesson.getByRole('button', { name: 'Replay Reviewed search', exact: true }).click();
      await expect(
        lesson.getByRole('button', { name: 'Replay Reviewed search', exact: true }),
      ).toBeEnabled();
      expect(
        (await api('browser.snapshot', { id: tabId })).some(
          (row: any) => row.text === 'Actual result: manual new keywords',
        ),
      ).toBe(true);

      const modalBounds = (await modal.boundingBox())!;
      expect(modalBounds.x, 'Teach dialog must remain inside the viewport').toBeGreaterThanOrEqual(
        0,
      );
      expect(modalBounds.x + modalBounds.width).toBeLessThanOrEqual(width);
      expect(
        await modal.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.left + 4, r.top + r.height / 2));
        }),
        'The app rail must not cover the teach dialog',
      ).toBe(true);
      expect((await auditPage(page)).findings).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath(`reviewed-${width}.png`) });
      await page.keyboard.press('Escape');
      challenge = true;
      await panel.getByRole('button', { name: 'Back to chat', exact: true }).click();
      await composer.fill('Replay while a human check is present');
      await composer.press('Enter');
      await expect(
        page.locator('.message-text').filter({ hasText: /Replay refused:.*Human check/ }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Open pages', exact: true }).click();
      await panel.getByRole('button', { name: 'Take over', exact: true }).click();
      await page.screenshot({
        path: testInfo.outputPath(`human-check-${width}.png`),
      });
      const checkBounds = (await screen.boundingBox())!;
      await screen.click({
        position: { x: (checkBounds.width * 580) / 1200, y: (checkBounds.height * 30) / 800 },
      });
      await expect(
        panel.getByRole('button', { name: 'Press Enter on page', exact: true }),
      ).toBeEnabled();
      challenge = false;
      await panel.getByRole('button', { name: 'Return to agent', exact: true }).click();
      expect((await api('browser.snapshot', { id: tabId })).at(-1).text).toBe('cleared');
      await panel.getByRole('button', { name: 'Back to chat', exact: true }).click();
      await composer.fill('Replay after the local check is solved');
      await composer.press('Enter');
      await expect(
        page.locator('.message-text').filter({ hasText: /Actual replay result:/ }),
      ).toHaveCount(2);
      await page.getByRole('button', { name: 'Open side panel', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Refresh page thumbnail', exact: true }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Refresh page thumbnail', exact: true }).click();
      await expect(page.getByAltText('Current browser page thumbnail')).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath(`thumbnail-${width}.png`) });
      expect(calls).toEqual([
        'browser_learn_skill',
        'browser_replay_skill',
        'browser_replay_skill',
        'browser_replay_skill',
      ]);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
      host.close();
      fixture.closeAllConnections();
      await new Promise<void>((resolve) => fixture.close(() => resolve()));
    }
  });

test('closing a tab waits for its in-flight screenshot', async ({ browser }) => {
  const host = await auditServer('browser-close-capture');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  let releaseCapture = () => {};
  const captureGate = new Promise<void>((resolve) => (releaseCapture = resolve));
  let captureStarted = () => {};
  const started = new Promise<void>((resolve) => (captureStarted = resolve));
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
    const agent = await api('agent.create', { name: 'Capture owner' });
    await api('browser.open', { agentId: agent.id });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    await page.route('**/api/command', async (route) => {
      if (route.request().postDataJSON()?.command === 'browser.view') {
        captureStarted();
        await captureGate;
      }
      await route.continue();
    });
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.getByRole('button', { name: 'Open Capture owner', exact: true }).click();
    await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    await started;
    const panel = page.locator('.side-panel');
    const close = panel.locator('.browser-tab-strip').getByRole('button', { name: /^Close / });
    await expect(close).toBeDisabled();
    releaseCapture();
    await expect(close).toBeEnabled();
    await close.click();
    await expect(panel.locator('.browser-tab-strip > div')).toHaveCount(0);
    await expect(panel.locator('.notice.error')).toHaveCount(0);
    expect((await api('workspace.snapshot')).browserTabs).toHaveLength(0);
    expect(errors).toEqual([]);
  } finally {
    releaseCapture();
    await context.close();
    host.close();
  }
});

test('an unacknowledged inline message retains its identity across closing the browser pane', async ({
  browser,
}) => {
  const host = await auditServer('inline-message-recovery');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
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
    const agent = await api('agent.create', { name: 'Message owner' });
    await api('browser.open', { agentId: agent.id });
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.getByRole('button', { name: 'Open Message owner', exact: true }).click();
    await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    let loseAcknowledgment = true;
    const ids: string[] = [];
    await page.route('**/api/command', async (route) => {
      const body = route.request().postDataJSON();
      if (body.command === 'message.send') {
        ids.push(body.input.clientMessageId);
        if (loseAcknowledgment) {
          loseAcknowledgment = false;
          const accepted = await route.fetch();
          expect(accepted.ok()).toBe(true);
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Fixture acknowledgment lost' }),
          });
          return;
        }
      }
      await route.continue();
    });
    const panel = page.locator('.side-panel');
    const input = panel.getByRole('textbox', { name: 'Message agent while browsing', exact: true });
    const send = panel.getByRole('button', { name: 'Send message to agent', exact: true });
    await input.fill('Retain this exact accepted message');
    await send.click();
    await expect(panel.getByRole('alert')).toHaveText('Fixture acknowledgment lost');
    await panel.getByRole('button', { name: 'Back to chat', exact: true }).click();
    await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    // The unacknowledged send is kept apart from the input, and Retry reuses its id.
    await expect(input).toHaveValue('');
    await expect(
      panel.getByText('Retain this exact accepted message', { exact: true }),
    ).toBeVisible();
    await panel.getByRole('button', { name: 'Retry previous message', exact: true }).click();
    await expect(
      panel.getByText('Retain this exact accepted message', { exact: true }),
    ).toHaveCount(0);
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(ids[0]);
    expect(
      (await api('workspace.snapshot')).deliveries.filter(
        (d: { text: string }) => d.text === 'Retain this exact accepted message',
      ),
    ).toHaveLength(1);
  } finally {
    host.close();
    await context.close();
  }
});

test('reopened browser pane observes send completion without losing newer edits', async ({
  browser,
}) => {
  const host = await auditServer('inline-message-pending');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  let release: (() => void) | undefined;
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
    const agent = await api('agent.create', { name: 'Pending owner' });
    await api('browser.open', { agentId: agent.id });
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.getByRole('button', { name: 'Open Pending owner', exact: true }).click();
    await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    let hold = true;
    let entered!: () => void;
    let received = new Promise<void>((resolve) => {
      entered = resolve;
    });
    let blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    const ids: string[] = [];
    await page.route('**/api/command', async (route) => {
      const body = route.request().postDataJSON();
      if (body.command === 'message.send') {
        ids.push(body.input.clientMessageId);
        if (hold) {
          entered();
          await blocked;
        }
      }
      await route.continue();
    });
    const panel = page.locator('.side-panel');
    const input = panel.getByRole('textbox', { name: 'Message agent while browsing', exact: true });
    const send = panel.getByRole('button', { name: 'Send message to agent', exact: true });
    const reopen = async () => {
      await panel.getByRole('button', { name: 'Back to chat', exact: true }).click();
      await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    };
    await input.fill('First pending message');
    await send.click();
    await received;
    await reopen();
    await expect(input).toHaveValue('First pending message');
    await expect(send).toBeDisabled();
    release!();
    await expect(input).toHaveValue('');
    await expect(panel.getByRole('status')).toContainText('Message accepted. Browser stays open.');

    received = new Promise<void>((resolve) => {
      entered = resolve;
    });
    blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    await input.fill('Second pending message');
    await send.click();
    await received;
    await reopen();
    await input.fill('Newer edit while pending');
    release!();
    await expect(send).toBeEnabled();
    await expect(input).toHaveValue('Newer edit while pending');
    hold = false;
    await send.click();
    await expect(input).toHaveValue('');
    expect(new Set(ids).size).toBe(3);
    const deliveries = (await api('workspace.snapshot')).deliveries;
    for (const text of [
      'First pending message',
      'Second pending message',
      'Newer edit while pending',
    ])
      expect(deliveries.filter((d: { text: string }) => d.text === text)).toHaveLength(1);
  } finally {
    release?.();
    await context.close();
    host.close();
  }
});

test('a failed pending send can be retried without replacing a newer browser-pane draft', async ({
  browser,
}) => {
  const host = await auditServer('inline-message-failed-pending');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  let release: (() => void) | undefined;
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
    const agent = await api('agent.create', { name: 'Retry owner' });
    await api('browser.open', { agentId: agent.id });
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.getByRole('button', { name: 'Open Retry owner', exact: true }).click();
    await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    let entered!: () => void;
    const received = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    let loseAcknowledgment = true;
    const ids: string[] = [];
    await page.route('**/api/command', async (route) => {
      const body = route.request().postDataJSON();
      if (body.command === 'message.send') {
        ids.push(body.input.clientMessageId);
        if (loseAcknowledgment) {
          loseAcknowledgment = false;
          const accepted = await route.fetch();
          expect(accepted.ok()).toBe(true);
          entered();
          await blocked;
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Fixture acknowledgment lost' }),
          });
          return;
        }
      }
      await route.continue();
    });
    const panel = page.locator('.side-panel');
    const input = panel.getByRole('textbox', { name: 'Message agent while browsing', exact: true });
    await input.fill('Earlier accepted message');
    await panel.getByRole('button', { name: 'Send message to agent', exact: true }).click();
    await received;
    await panel.getByRole('button', { name: 'Back to chat', exact: true }).click();
    await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    await input.fill('New unsent draft');
    release!();
    await expect(panel.getByRole('alert')).toContainText('Fixture acknowledgment lost');
    await expect(panel.getByText('Earlier accepted message', { exact: true })).toBeVisible();
    await panel.getByRole('button', { name: 'Retry previous message', exact: true }).click();
    await expect(input).toHaveValue('New unsent draft');
    await expect(
      panel.getByRole('button', { name: 'Send message to agent', exact: true }),
    ).toBeEnabled();
    expect(ids[1]).toBe(ids[0]);
    await panel.getByRole('button', { name: 'Send message to agent', exact: true }).click();
    await expect(input).toHaveValue('');
    expect(ids[2]).not.toBe(ids[0]);
    const deliveries = (await api('workspace.snapshot')).deliveries;
    for (const text of ['Earlier accepted message', 'New unsent draft'])
      expect(deliveries.filter((d: { text: string }) => d.text === text)).toHaveLength(1);
  } finally {
    release?.();
    await context.close();
    host.close();
  }
});

test('a failed browser send survives reload and retries with its original message id', async ({
  browser,
}) => {
  const host = await auditServer('failed-pending-survives-reload');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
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
    const agent = await api('agent.create', { name: 'Reload owner' });
    await api('browser.open', { agentId: agent.id });
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    const openPages = async () => {
      await page.getByRole('button', { name: 'Open Reload owner', exact: true }).click();
      await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    };
    await openPages();
    const ids: string[] = [];
    let loseAcknowledgment = true;
    await page.route('**/api/command', async (route) => {
      const body = route.request().postDataJSON();
      if (body.command === 'message.send') {
        ids.push(body.input.clientMessageId);
        if (loseAcknowledgment) {
          loseAcknowledgment = false;
          // The server accepts the message; only its acknowledgment is lost.
          const accepted = await route.fetch();
          expect(accepted.ok()).toBe(true);
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Fixture acknowledgment lost' }),
          });
          return;
        }
      }
      await route.continue();
    });
    const panel = page.locator('.side-panel');
    const input = panel.getByRole('textbox', { name: 'Message agent while browsing', exact: true });
    const send = panel.getByRole('button', { name: 'Send message to agent', exact: true });
    await input.fill('Survives a reload');
    await send.click();
    await expect(panel.getByRole('alert')).toHaveText('Fixture acknowledgment lost');
    await page.reload();
    await openPages();
    // The unacknowledged send is kept apart from the input, with its original id.
    await expect(input).toHaveValue('');
    await expect(panel.getByText('Survives a reload', { exact: true })).toBeVisible();
    // Typing a new message does not change the failed send's id.
    await input.fill('A newer message');
    await panel.getByRole('button', { name: 'Retry previous message', exact: true }).click();
    await expect(panel.getByText('Survives a reload', { exact: true })).toHaveCount(0);
    await expect(input).toHaveValue('A newer message');
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(ids[0]);
    const deliveries = (await api('workspace.snapshot')).deliveries;
    expect(deliveries.filter((d: { text: string }) => d.text === 'Survives a reload')).toHaveLength(
      1,
    );
    // An accepted retry clears the persisted record too.
    await page.reload();
    await openPages();
    await expect(panel.getByText('Survives a reload', { exact: true })).toHaveCount(0);
  } finally {
    await context.close();
    host.close();
  }
});

test('a discarded failed browser send is not restored after reload', async ({ browser }) => {
  const host = await auditServer('failed-pending-discard-reload');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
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
    const agent = await api('agent.create', { name: 'Discard owner' });
    await api('browser.open', { agentId: agent.id });
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    const openPages = async () => {
      await page.getByRole('button', { name: 'Open Discard owner', exact: true }).click();
      await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    };
    await openPages();
    await page.route('**/api/command', async (route) => {
      if (route.request().postDataJSON().command === 'message.send')
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Fixture send refused' }),
        });
      else await route.continue();
    });
    const panel = page.locator('.side-panel');
    const input = panel.getByRole('textbox', { name: 'Message agent while browsing', exact: true });
    await input.fill('Discard me');
    await panel.getByRole('button', { name: 'Send message to agent', exact: true }).click();
    await expect(panel.getByRole('alert')).toHaveText('Fixture send refused');
    await page.reload();
    await openPages();
    await expect(panel.getByText('Discard me', { exact: true })).toBeVisible();
    // Discarding removes the failed send; editing the input does not.
    await panel.getByRole('button', { name: 'Discard previous message', exact: true }).click();
    await expect(panel.getByText('Discard me', { exact: true })).toHaveCount(0);
    await page.reload();
    await openPages();
    await expect(panel.getByText('Discard me', { exact: true })).toHaveCount(0);
    await expect(input).toHaveValue('');
  } finally {
    await context.close();
    host.close();
  }
});

test('a failed send whose save is refused says reload recovery is unavailable', async ({
  browser,
}) => {
  const host = await auditServer('failed-save-refused');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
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
    const agent = await api('agent.create', { name: 'Save owner' });
    await api('browser.open', { agentId: agent.id });
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('agentdesk:started', 'yes');
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === 'agentdesk:browser-failed-messages:v1')
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        return write.call(this, key, value);
      };
    });
    await page.goto(host.base);
    await page.getByRole('button', { name: 'Open Save owner', exact: true }).click();
    await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    await page.route('**/api/command', async (route) => {
      if (route.request().postDataJSON().command === 'message.send')
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Fixture send refused' }),
        });
      else await route.continue();
    });
    const panel = page.locator('.side-panel');
    await panel
      .getByRole('textbox', { name: 'Message agent while browsing', exact: true })
      .fill('Not persisted');
    await panel.getByRole('button', { name: 'Send message to agent', exact: true }).click();
    await expect(panel.getByText('Not persisted', { exact: true })).toBeVisible();
    await expect(
      panel.getByText(
        'This unsent message could not be saved in this browser, so reload recovery is unavailable.',
        { exact: true },
      ),
    ).toBeVisible();
    // The retry id is stated once, and the storage limitation is named on the pane.
    await expect(
      panel.getByText(
        'Retry sends this message with its original id. To change the text, discard it and write a new message.',
        { exact: true },
      ),
    ).toBeVisible();
    await expect(panel.getByText(/^Limitation: unsent text is stored unencrypted/)).toBeVisible();
  } finally {
    await context.close();
    host.close();
  }
});

test('a 401 response clears stored failed browser sends', async ({ browser }) => {
  const host = await auditServer('failed-401-clears');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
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
    const agent = await api('agent.create', { name: 'Expiry owner' });
    await api('browser.open', { agentId: agent.id });
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.getByRole('button', { name: 'Open Expiry owner', exact: true }).click();
    await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    let expired = false;
    await page.route('**/api/command', async (route) => {
      const body = route.request().postDataJSON();
      if (expired) {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Session expired' }),
        });
      } else if (body.command === 'message.send') {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Fixture send refused' }),
        });
      } else await route.continue();
    });
    const panel = page.locator('.side-panel');
    await panel
      .getByRole('textbox', { name: 'Message agent while browsing', exact: true })
      .fill('Expires with session');
    await panel.getByRole('button', { name: 'Send message to agent', exact: true }).click();
    await expect(panel.getByRole('alert')).toHaveText('Fixture send refused');
    expect(
      await page.evaluate(() => localStorage.getItem('agentdesk:browser-failed-messages:v1')),
    ).not.toBeNull();
    expired = true;
    // The owner's login-request poll runs every two seconds and now receives 401.
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('agentdesk:browser-failed-messages:v1')))
      .toBeNull();
  } finally {
    await context.close();
    host.close();
  }
});

test('a refused clear of a sent message stored copy is reported, retried, and never resent', async ({
  browser,
}) => {
  const host = await auditServer('failed-clear-refused');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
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
    const agent = await api('agent.create', { name: 'Clear owner' });
    await api('browser.open', { agentId: agent.id });
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('agentdesk:started', 'yes');
      const key = 'agentdesk:browser-failed-messages:v1';
      const write = Storage.prototype.setItem;
      const remove = Storage.prototype.removeItem;
      (window as any).__refuseStore = false;
      Storage.prototype.setItem = function (k: string, value: string) {
        if (k === key && (window as any).__refuseStore)
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        return write.call(this, k, value);
      };
      Storage.prototype.removeItem = function (k: string) {
        if (k === key && (window as any).__refuseStore)
          throw new DOMException('Access denied', 'SecurityError');
        return remove.call(this, k);
      };
    });
    await page.goto(host.base);
    await page.getByRole('button', { name: 'Open Clear owner', exact: true }).click();
    await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    const ids: string[] = [];
    let loseAcknowledgment = true;
    await page.route('**/api/command', async (route) => {
      const body = route.request().postDataJSON();
      if (body.command === 'message.send') {
        ids.push(body.input.clientMessageId);
        if (loseAcknowledgment) {
          loseAcknowledgment = false;
          const accepted = await route.fetch();
          expect(accepted.ok()).toBe(true);
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Fixture acknowledgment lost' }),
          });
          return;
        }
      }
      await route.continue();
    });
    const panel = page.locator('.side-panel');
    await panel
      .getByRole('textbox', { name: 'Message agent while browsing', exact: true })
      .fill('Clear me once');
    await panel.getByRole('button', { name: 'Send message to agent', exact: true }).click();
    await expect(panel.getByRole('alert')).toHaveText('Fixture acknowledgment lost');
    // The stored copy can no longer be cleared after the retry is accepted.
    await page.evaluate(() => {
      (window as any).__refuseStore = true;
    });
    await panel.getByRole('button', { name: 'Retry previous message', exact: true }).click();
    const clearNotice =
      'The saved copy of a sent message could not be cleared. Retrying now. Do not send this message again.';
    await expect(panel.getByText(clearNotice, { exact: true })).toBeVisible();
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(ids[0]);
    await page.evaluate(() => {
      (window as any).__refuseStore = false;
    });
    // The retry clears the copy without sending the message again.
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('agentdesk:browser-failed-messages:v1')))
      .toBeNull();
    await expect(panel.getByText(clearNotice, { exact: true })).toHaveCount(0);
    expect(ids).toHaveLength(2);
    const deliveries = (await api('workspace.snapshot')).deliveries;
    expect(deliveries.filter((d: { text: string }) => d.text === 'Clear me once')).toHaveLength(1);
  } finally {
    await context.close();
    host.close();
  }
});

test('a 401 from the send itself clears the stored copy and does not store it again', async ({
  browser,
}) => {
  const host = await auditServer('failed-send-401');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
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
    const agent = await api('agent.create', { name: 'Session owner' });
    await api('browser.open', { agentId: agent.id });
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.getByRole('button', { name: 'Open Session owner', exact: true }).click();
    await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    await page.route('**/api/command', async (route) => {
      if (route.request().postDataJSON().command === 'message.send')
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Session expired' }),
        });
      else await route.continue();
    });
    const panel = page.locator('.side-panel');
    await panel
      .getByRole('textbox', { name: 'Message agent while browsing', exact: true })
      .fill('Sent while expired');
    await panel.getByRole('button', { name: 'Send message to agent', exact: true }).click();
    // The 401 signs the person out, so the pane goes away.
    await expect(panel).toHaveCount(0);
    expect(
      await page.evaluate(() => localStorage.getItem('agentdesk:browser-failed-messages:v1')),
    ).toBeNull();
  } finally {
    await context.close();
    host.close();
  }
});

async function unsentPaneWithStoredCopy(browser: import('@playwright/test').Browser, name: string) {
  const host = await auditServer(name);
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  const session = await fixtureLogin(context.request, host.base);
  const api = async (command: string, input: unknown = {}) => {
    const response = await context.request.post(host.base + '/api/command', {
      headers: { 'X-CSRF-Token': session.csrf },
      data: { command, input },
    });
    expect(response.ok(), await response.text()).toBe(true);
    return (await response.json()).result;
  };
  const agent = await api('agent.create', { name: 'Stored owner' });
  await api('browser.open', { agentId: agent.id });
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
  await page.goto(host.base);
  await page.getByRole('button', { name: 'Open Stored owner', exact: true }).click();
  await page.getByRole('button', { name: 'Open pages', exact: true }).click();
  await page.route('**/api/command', async (route) => {
    if (route.request().postDataJSON().command === 'message.send')
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Fixture send unavailable' }),
      });
    else await route.continue();
  });
  const panel = page.locator('.side-panel');
  await panel
    .getByRole('textbox', { name: 'Message agent while browsing', exact: true })
    .fill('Kept for sign-out');
  await panel.getByRole('button', { name: 'Send message to agent', exact: true }).click();
  await expect(panel.getByRole('alert')).toHaveText('Fixture send unavailable');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('agentdesk:browser-failed-messages:v1')))
    .not.toBeNull();
  return { host, context, page, panel };
}

test('sign-out clears every stored unsent browser message', async ({ browser }) => {
  test.setTimeout(90000);
  const { host, context, page } = await unsentPaneWithStoredCopy(browser, 'failed-signout');
  try {
    await page.locator('button[aria-label="Settings"]').click();
    await page
      .getByRole('navigation', { name: 'Settings sections' })
      .getByRole('button', { name: 'Profile', exact: true })
      .click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Sign in to AgentDesk' })).toBeVisible();
    expect(
      await page.evaluate(() => localStorage.getItem('agentdesk:browser-failed-messages:v1')),
    ).toBeNull();
  } finally {
    await context.close();
    host.close();
  }
});

test('the unsent pane states the protection limitation beside a stored copy', async ({
  browser,
}) => {
  const { host, context, panel } = await unsentPaneWithStoredCopy(browser, 'failed-limitation');
  try {
    await expect(
      panel.getByText(
        'Limitation: unsent text is stored unencrypted in this browser and is cleared on sign-out or after 7 days.',
        { exact: true },
      ),
    ).toBeVisible();
  } finally {
    await context.close();
    host.close();
  }
});
