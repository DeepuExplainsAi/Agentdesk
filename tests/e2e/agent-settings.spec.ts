import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { auditPage } from '../../scripts/audit/geometry';

for (const width of [1440, 1024, 390])
  test(`agent settings search, appearance, voice preferences and save recovery at ${width}`, async ({
    browser,
  }) => {
    const fixture = createServer(async (req, res) => {
      for await (const _ of req) {
        /* Consume the local compatible request. */
      }
      res.setHeader('Content-Type', 'text/event-stream');
      res.end(
        'data: ' +
          JSON.stringify({ choices: [{ delta: { content: 'Actual configured reply' } }] }) +
          '\n\ndata: [DONE]\n\n',
      );
    });
    await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${(fixture.address() as { port: number }).port}/v1`;
    const host = await auditServer('agent-settings', { AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1' });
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
        name: 'Configured local models',
        baseUrl,
        models: ['primary', 'primary|reader', 'backup-one', 'backup-two'],
      });
      const agent = await api('agent.create', {
        name: 'Settings reader',
        provider: provider.id,
        model: 'primary',
      });
      const peer = await api('agent.create', { name: 'Independent reader' });
      await api('memory.save', { agentId: agent.id, text: 'Scoped reader memory' });
      await api('memory.save', { agentId: peer.id, text: 'Private peer memory' });
      await api('skill.save', {
        name: 'reader-local',
        description: 'Scoped local skill',
        content: 'Read carefully.',
        agentIds: [agent.id],
        enabled: true,
      });
      await api('skill.save', {
        name: 'peer-local',
        description: 'Peer local skill',
        content: 'Peer only.',
        agentIds: [peer.id],
        enabled: true,
      });
      await api('table.save', {
        name: 'Reader table',
        columns: ['Value'],
        grants: [{ agentId: agent.id, write: false }],
      });
      const delivery = await api('message.send', {
        agentId: agent.id,
        text: 'Initial chat',
        attachments: [{ name: 'reader.txt', size: 3, content: 'data:text/plain;base64,YWJj' }],
        clientMessageId: 'settings-initial',
      });
      await expect
        .poll(
          async () =>
            (await api('workspace.snapshot')).deliveries.find((row: any) => row.id === delivery.id)
              ?.status,
        )
        .toBe('complete');
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(() => {
        localStorage.setItem('agentdesk:started', 'yes');
        (window as any).__spoken = [];
        class Utterance {
          text: string;
          constructor(text: string) {
            this.text = text;
          }
        }
        Object.defineProperty(window, 'SpeechSynthesisUtterance', {
          configurable: true,
          value: Utterance,
        });
        Object.defineProperty(window, 'speechSynthesis', {
          configurable: true,
          value: {
            cancel() {},
            speak(utterance: { text: string }) {
              (window as any).__spoken.push(utterance.text);
            },
          },
        });
      });
      await page.goto(host.base);
      if (!(await page.locator('aside.sidebar').isVisible()))
        await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
      await page.getByRole('button', { name: 'Open Settings reader', exact: true }).click();
      await page.locator('.agent-title').click();
      const editor = page.locator('.editing-agent');
      await editor.getByRole('button', { name: 'Browse models', exact: true }).click();
      const picker = page.getByRole('dialog', { name: 'Choose model', exact: true });
      await expect(picker).toBeVisible();
      await picker
        .getByRole('searchbox', { name: 'Search models', exact: true })
        .fill('no-such-model');
      await expect(picker.locator('.model-choice-option')).toHaveCount(0);
      await picker
        .getByRole('searchbox', { name: 'Search models', exact: true })
        .fill('primary|reader');
      await picker.getByRole('button', { name: 'primary|reader', exact: true }).click();
      await picker
        .getByRole('combobox', { name: 'Reasoning effort', exact: true })
        .selectOption('high');
      await picker.getByRole('button', { name: 'Save changes', exact: true }).click();
      await expect(picker).toHaveCount(0);
      await expect
        .poll(
          async () =>
            (await api('workspace.snapshot')).agents.find((row: any) => row.id === agent.id)?.model,
        )
        .toBe('primary|reader');
      await page.route('**/api/command', async (route) => {
        const request = route.request().postDataJSON();
        if (request?.command === 'agent.update' && request.input.id === agent.id)
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Local save interruption' }),
          });
        else await route.continue();
      });
      await editor
        .getByRole('textbox', { name: 'Description', exact: true })
        .fill('A retained settings draft');
      await expect(editor.getByRole('status')).toContainText(
        'Could not save settings. Your draft is still here.',
      );
      await expect(editor.getByRole('textbox', { name: 'Description', exact: true })).toHaveValue(
        'A retained settings draft',
      );
      await page.unroute('**/api/command');
      await editor.getByRole('button', { name: 'Retry saving', exact: true }).click();
      await expect(editor.getByRole('status')).toHaveText('Settings saved');
      await editor
        .getByRole('combobox', { name: 'Chat color', exact: true })
        .selectOption('violet');
      await editor.getByRole('switch', { name: 'Voice conversation', exact: true }).click();
      await editor.getByRole('switch', { name: 'Spoken replies', exact: true }).click();
      await editor.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(editor).toHaveCount(0);
      await expect(page.locator('.conversation')).toHaveAttribute('data-chat-color', 'violet');
      const bubble = page.locator('.message.user .message-bubble').first();
      expect(await bubble.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
        'rgb(200, 185, 239)',
      );
      await expect(
        page.getByRole('button', { name: 'Voice conversation', exact: true }),
      ).toBeDisabled();
      expect(await page.evaluate(() => (window as any).__spoken)).toEqual([]);
      await page
        .getByRole('textbox', { name: 'Message Settings reader', exact: true })
        .fill('Speak only this new answer');
      await page.getByRole('button', { name: 'Send message', exact: true }).click();
      await expect
        .poll(() => page.evaluate(() => (window as any).__spoken))
        .toEqual(['Actual configured reply']);
      mkdirSync('.agentdesk/round16/settings/journeys', { recursive: true });
      expect((await auditPage(page)).findings).toEqual([]);
      await page.screenshot({
        path: `.agentdesk/round16/settings/journeys/${width}-appearance.png`,
      });
      await page.reload();
      await expect(page.locator('.conversation')).toHaveAttribute('data-chat-color', 'violet');
      expect(await page.evaluate(() => (window as any).__spoken)).toEqual([]);
      await page.locator('.agent-title').click();
      await expect(editor.getByRole('textbox', { name: 'Description', exact: true })).toHaveValue(
        'A retained settings draft',
      );
      expect(
        (await api('workspace.snapshot')).agents.find((row: any) => row.id === agent.id)?.model,
      ).toBe('primary|reader');
      await expect(editor.getByRole('combobox', { name: 'Model', exact: true })).toHaveValue(
        JSON.stringify([provider.id, 'primary|reader']),
      );
      await expect(
        editor.getByRole('switch', { name: 'Spoken replies', exact: true }),
      ).toHaveAttribute('aria-checked', 'true');
      await editor.getByRole('button', { name: 'Cancel', exact: true }).click();
      if (!(await page.locator('aside.sidebar').isVisible()))
        await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
      await page.getByRole('button', { name: 'Open Independent reader', exact: true }).click();
      await page.locator('.agent-title').click();
      await expect(editor.getByRole('combobox', { name: 'Chat color', exact: true })).toHaveValue(
        'inherit',
      );
      await expect(
        editor.getByRole('switch', { name: 'Spoken replies', exact: true }),
      ).toHaveAttribute('aria-checked', 'false');
      expect(
        (await api('workspace.snapshot')).agents.find((row: any) => row.id === peer.id)
          ?.voiceEnabled,
      ).toBe(true);
      await editor.getByRole('button', { name: 'Cancel', exact: true }).click();
      if (!(await page.locator('aside.sidebar').isVisible()))
        await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
      await page.getByRole('button', { name: 'Open Settings reader', exact: true }).click();
      await page.locator('.agent-title').click();
      const collection = (name: string) =>
        editor.locator('details.agent-collection').filter({
          has: page.locator('summary').filter({ hasText: new RegExp('^' + name + '\\s') }),
        });
      await expect(collection('Files').locator('summary')).toContainText('3 byte');
      await expect(collection('Tables').locator('summary .badge')).toHaveText('1');
      await collection('Memories').locator('summary').click();
      await expect(collection('Memories')).toContainText('Scoped reader memory');
      await expect(collection('Memories')).not.toContainText('Private peer memory');
      await collection('Skills').locator('summary').click();
      await collection('Skills').getByRole('button', { name: 'Skills', exact: true }).click();
      const skills = page.getByRole('dialog', { name: 'Skills', exact: true });
      await expect(skills).toContainText('reader-local');
      await expect(skills).not.toContainText('peer-local');
      await skills.getByRole('button', { name: 'Local', exact: true }).click();
      await expect(skills).toContainText('v1');
      await skills.getByRole('switch').click();
      await skills.getByRole('button', { name: 'Enabled', exact: true }).click();
      await expect(skills.locator('.skill-list-row')).toHaveCount(0);
      await skills.getByRole('button', { name: 'Local', exact: true }).click();
      await skills.getByRole('switch').click();
      await skills.getByRole('button', { name: 'Close dialog', exact: true }).click();
      let failLoad = true;
      await page.route('**/api/command', async (route) => {
        if (failLoad && route.request().postDataJSON()?.command === 'provider.agentBackups') {
          failLoad = false;
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Local backup load interruption' }),
          });
        } else await route.continue();
      });
      await editor.getByRole('button', { name: /^Backup models/ }).click();
      const backups = page.locator('.side-panel');
      await expect(backups.getByRole('alert')).toBeVisible();
      await expect(
        backups.getByRole('button', { name: 'Add backup model', exact: true }),
      ).toBeDisabled();
      await backups.getByRole('button', { name: 'Retry', exact: true }).click();
      await page.unroute('**/api/command');
      await expect(backups).toContainText('No backup models configured.');
      for (const model of ['backup-one', 'backup-two']) {
        await backups.getByRole('button', { name: 'Add backup model', exact: true }).click();
        await picker.getByRole('searchbox').fill(model);
        await picker.getByRole('button', { name: model, exact: true }).click();
        await picker.getByRole('button', { name: 'Save changes', exact: true }).click();
      }
      await backups.getByRole('button', { name: 'Move backup 2 up', exact: true }).click();
      await page.route('**/api/command', async (route) => {
        if (route.request().postDataJSON()?.command === 'provider.backups')
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Backup save interruption' }),
          });
        else await route.continue();
      });
      await backups.getByRole('button', { name: 'Save changes', exact: true }).click();
      await expect(backups.getByRole('alert')).toContainText('Backup save interruption');
      await expect(backups.locator('.backup-model-list li').first()).toContainText('backup-two');
      await page.unroute('**/api/command');
      await backups.getByRole('button', { name: 'Save changes', exact: true }).click();
      await expect(
        backups.getByRole('button', { name: 'Save changes', exact: true }),
      ).toBeDisabled();
      await page.reload();
      await page.locator('.agent-title').click();
      await editor.getByRole('button', { name: /^Backup models/ }).click();
      await expect(backups.locator('.backup-model-list li').first()).toContainText('backup-two');
      expect(await api('provider.agentBackups', { agentId: peer.id })).toEqual([]);
      expect(
        (await api('provider.agentBackups', { agentId: agent.id })).map((row: any) => row.model),
      ).toEqual(['backup-two', 'backup-one']);
      await backups.getByRole('button', { name: 'Remove backup 2', exact: true }).click();
      await backups.getByRole('button', { name: 'Save changes', exact: true }).click();
      await expect(backups.locator('.backup-model-list li')).toHaveCount(1);
      await expect(
        backups.getByRole('button', { name: 'Save changes', exact: true }),
      ).toBeDisabled();
      if (!(await page.locator('aside.sidebar').isVisible()))
        await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
      await page.getByRole('button', { name: 'Open Independent reader', exact: true }).click();
      await expect(backups).toContainText('No backup models configured.');
      await expect(backups.locator('.backup-model-list li')).toHaveCount(0);
      await expect(
        backups.getByRole('button', { name: 'Save changes', exact: true }),
      ).toBeDisabled();
      expect(
        (await api('provider.agentBackups', { agentId: agent.id })).map((row: any) => row.model),
      ).toEqual(['backup-two']);
      expect((await auditPage(page)).findings).toEqual([]);
      await page.screenshot({ path: `.agentdesk/round16/settings/journeys/${width}-backups.png` });
      expect(errors).toEqual([]);
    } finally {
      try {
        await context.close();
      } finally {
        host.close();
        fixture.closeAllConnections();
        await new Promise<void>((resolve) => fixture.close(() => resolve()));
      }
    }
  });

for (const width of [1440, 1024, 390])
  test(`scoped skill origin, creation, toggle and reload at ${width}`, async ({ browser }) => {
    const host = await auditServer('agent-skill-settings');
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
      const agent = await api('agent.create', { name: 'Skill reader' });
      const peer = await api('agent.create', { name: 'Skill peer' });
      const entry = (await api('catalog.list')).find(
        (row: { kind: string }) => row.kind === 'skill',
      );
      const installed = await api('catalog.install', { id: entry.id });
      const catalogSkill = (await api('workspace.snapshot')).skills.find(
        (row: { id: string }) => row.id === installed.recordId,
      );
      await api('skill.save', { ...catalogSkill, agentIds: [agent.id] });
      const page = await context.newPage();
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      const open = async () => {
        if (!(await page.locator('aside.sidebar').isVisible()))
          await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
        await page.getByRole('button', { name: 'Open Skill reader', exact: true }).click();
        await page.locator('.agent-title').click();
        const collection = page
          .locator('.editing-agent details.agent-collection')
          .filter({ has: page.locator('summary').filter({ hasText: /^Skills\s/ }) });
        await collection.locator('summary').click();
        await collection.getByRole('button', { name: 'Skills', exact: true }).click();
      };
      await open();
      const skills = page.getByRole('dialog', { name: 'Skills', exact: true });
      await expect(skills).toContainText(catalogSkill.name);
      await skills.getByRole('button', { name: 'Local', exact: true }).click();
      await expect(skills.locator('.skill-list-row')).toHaveCount(0);
      await skills.getByRole('button', { name: 'Create skill', exact: true }).click();
      const form = page.getByRole('dialog', { name: 'A skill worth sharing', exact: true });
      await form.getByRole('textbox', { name: 'Skill name', exact: true }).fill('authored-reader');
      await form
        .getByRole('textbox', { name: 'Description', exact: true })
        .fill('A scoped authored skill');
      await form
        .getByRole('textbox', { name: 'Instructions (Markdown)', exact: true })
        .fill('Summarize the selected document.');
      await expect(form.getByRole('checkbox', { name: 'Skill reader', exact: true })).toBeChecked();
      await expect(
        form.getByRole('checkbox', { name: 'Skill peer', exact: true }),
      ).not.toBeChecked();
      await form.getByRole('button', { name: 'Save skill', exact: true }).click();
      await expect(form).toHaveCount(0);
      await expect(skills).toContainText('authored-reader');
      await expect(skills).toContainText('v1');
      await skills.getByRole('switch', { name: 'Enable authored-reader', exact: true }).click();
      await expect(
        skills.getByRole('switch', { name: 'Enable authored-reader', exact: true }),
      ).toHaveAttribute('aria-checked', 'false');
      await page.reload();
      await open();
      await skills.getByRole('button', { name: 'Enabled', exact: true }).click();
      await expect(skills).not.toContainText('authored-reader');
      await expect(skills).toContainText(catalogSkill.name);
      await skills.getByRole('button', { name: 'Local', exact: true }).click();
      await expect(skills).toContainText('authored-reader');
      await expect(skills).not.toContainText(catalogSkill.name);
      expect((await auditPage(page)).findings).toEqual([]);
      const saved = (await api('workspace.snapshot')).skills.find(
        (row: { name: string }) => row.name === 'authored-reader',
      );
      expect(saved).toMatchObject({
        origin: 'local',
        enabled: false,
        agentIds: [agent.id],
        revision: 2,
      });
      expect(saved.agentIds).not.toContain(peer.id);
      await page.screenshot({ path: `.agentdesk/round16/settings/journeys/${width}-skills.png` });
    } finally {
      try {
        await context.close();
      } finally {
        host.close();
      }
    }
  });
