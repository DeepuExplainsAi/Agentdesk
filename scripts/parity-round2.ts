/** Section-by-section captures against an isolated local review workspace. */
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../server/chromium';
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
const base = process.env.AGENTDESK_PARITY_URL || 'http://127.0.0.1:3006';
const section = process.argv[2] || 'main';
const dir = 'artifacts/parity-round2';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch(await chromiumOptions());
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const manifestPath = dir + '/captures.json';
let records: { section: string; screen: string; file: string }[] = existsSync(manifestPath)
  ? JSON.parse(readFileSync(manifestPath, 'utf8'))
  : [];
records = records.filter((r) => r.section !== section);
async function shot(screen: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  const file = `${dir}/${section}-${screen}.png`;
  await page.screenshot({ path: file, animations: 'disabled' });
  records.push({ section, screen, file });
}
async function api(command: string, input: unknown = {}) {
  await context.request.get(base + '/api/session');
  const r = await context.request.post(base + '/api/command', { data: { command, input } });
  if (!r.ok()) throw new Error('Review command failed: ' + command);
  return (await r.json()).result;
}
async function nav(name: string) {
  await page
    .getByRole('navigation', { name: 'Pages', exact: true })
    .getByRole('button', { name, exact: true })
    .click();
}
try {
  await page.goto(base);
  if (section === 'onboarding') {
    await page.getByRole('heading', { name: 'Build your AI team.' }).waitFor();
    await shot('team');
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await shot('language');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await shot('signin');
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill('owner@example.test');
    await page.getByRole('button', { name: 'Send sign-in code', exact: true }).click();
    await shot('unavailable');
    await page.getByRole('button', { name: 'Preview code screen', exact: false }).click();
    await shot('code-unavailable');
    await page.getByRole('button', { name: 'Continue on this computer', exact: true }).click();
    await page.getByRole('button', { name: 'Use free models', exact: false }).click();
    await shot('create-empty');
    await api('workspace.demo');
  } else {
    const state = await api('workspace.snapshot');
    if (!state.agents.length)
      throw new Error('Run onboarding captures first in a fresh isolated review workspace.');
    const agent = state.agents[0];
    await page.getByRole('button', { name: `Open ${agent.name}`, exact: true }).click();
    switch (section) {
      case 'main':
        await shot('chat');
        await page.getByRole('button', { name: 'Workspace settings', exact: true }).click();
        await page.getByRole('button', { name: 'Server layout', exact: false }).click();
        await shot('server-rail');
        await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
        await shot('compact-sidebar');
        await page.getByRole('button', { name: 'Expand sidebar search', exact: true }).click();
        await shot('expanded-sidebar');
        break;
      case 'server':
        await page.getByRole('button', { name: 'Workspace settings', exact: true }).click();
        await shot('menu');
        await page
          .locator('.server-menu')
          .getByRole('button', { name: 'Server settings', exact: true })
          .click();
        await page.getByRole('button', { name: 'Your settings', exact: true }).waitFor();
        await shot('local-settings');
        await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
        await page.getByRole('button', { name: 'Workspace settings', exact: true }).click();
        await page
          .locator('.server-menu')
          .getByRole('button', { name: 'Add a server', exact: true })
          .click();
        await shot('team');
        await page.getByRole('button', { name: 'Add a server · Coming soon', exact: true }).click();
        await shot('pricing-unavailable');
        await page.getByRole('button', { name: 'Close preview', exact: true }).click();
        await page.getByRole('button', { name: 'Roles & access', exact: true }).click();
        await shot('roles-unavailable');
        await page.getByRole('button', { name: 'Remote & mobile', exact: true }).click();
        await shot('remote-unavailable');
        break;
      case 'settings':
        await page.getByRole('button', { name: 'Settings', exact: true }).click();
        for (const name of [
          'General',
          'Appearance',
          'Notifications',
          'Voice',
          'Keyboard',
          'Profile',
          'Billing',
          'Invite friends',
          'Mobile Connect',
          'App behavior',
          'Dynamic Island',
          'Agent dock',
          'Computer Use',
          'Updates',
        ]) {
          await page
            .getByRole('navigation', { name: 'Settings sections', exact: true })
            .getByRole('button', { name, exact: true })
            .click();
          await shot(name.toLowerCase().replaceAll(' ', '-'));
        }
        await page.getByRole('button', { name: 'Local server settings', exact: true }).click();
        await shot('local-general');
        for (const name of [
          'Providers',
          'Personality',
          'Agent defaults',
          'Memory',
          'Vault',
          'Browser profiles',
          'Routines',
          'Sites',
          'Members',
          'Permissions',
          'Audit log',
          'Storage',
          'Remote desktop',
          'Import',
          'Transfer',
          'Experimental',
        ]) {
          await page
            .getByRole('navigation', { name: 'Settings sections', exact: true })
            .getByRole('button', { name, exact: true })
            .click();
          await shot('local-' + name.toLowerCase().replaceAll(' ', '-'));
        }
        break;
      case 'browser':
        await page.getByRole('button', { name: 'Open side panel', exact: true }).click();
        await shot('launcher');
        await page.getByRole('button', { name: 'Open Browser', exact: true }).click();
        await shot('browser-empty');
        for (const name of ['Files', 'Threads', 'Terminal']) {
          await page.locator('.panel-tabs').getByRole('button', { name, exact: true }).click();
          await shot(name.toLowerCase());
        }
        break;
      case 'chat':
        await page.getByPlaceholder('Message ' + agent.name + '…').fill('@');
        await shot('mention');
        await page.getByPlaceholder('Message ' + agent.name + '…').fill('A local review draft');
        await shot('draft');
        await page.getByRole('button', { name: 'Add to prompt', exact: true }).click();
        await shot('add');
        await page.getByRole('button', { name: 'Add to prompt', exact: true }).click();
        await page.locator('.message.assistant').first().hover();
        await shot('hover');
        await page
          .getByRole('button', { name: 'More message actions', exact: true })
          .first()
          .click();
        await shot('more');
        await page.getByRole('button', { name: 'Reply', exact: true }).click();
        await shot('reply');
        await page.getByRole('button', { name: 'Cancel reply', exact: true }).click();
        await page.getByRole('button', { name: 'Pinned messages', exact: true }).click();
        await shot('pins');
        await page.getByRole('button', { name: 'Pinned messages', exact: true }).click();
        await api('agent.message', {
          fromId: agent.id,
          toId: state.agents[1].id,
          text: 'Please review these local notes.',
          clientMessageId: crypto.randomUUID(),
        });
        await page.reload();
        await page.getByRole('button', { name: 'Open ' + agent.name, exact: true }).click();
        await page.getByRole('button', { name: /messages? with agents/ }).click();
        await shot('agent-exchanges');
        break;
      case 'editor':
        await page.getByRole('button', { name: 'New chat', exact: true }).click();
        await page
          .locator('.sidebar-menu')
          .getByRole('button', { name: /New agent/ })
          .click();
        await shot('create');
        await page.getByRole('button', { name: 'Avatar shape 12', exact: true }).click();
        await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Round two review');
        await page
          .getByRole('textbox', { name: 'What should this agent help with?', exact: true })
          .fill('Review local project notes and suggest a next step.');
        await shot('filled');
        await page.getByRole('button', { name: 'Create agent', exact: true }).click();
        await shot('created');
        await page.locator('.agent-title').click();
        await shot('settings');
        await page.getByRole('button', { name: 'Change avatar', exact: true }).click();
        await shot('twelve-avatars');
        await page.getByRole('button', { name: 'Change avatar', exact: true }).click();
        await page
          .locator('.editing-agent')
          .getByRole('button', { name: 'Advanced', exact: true })
          .scrollIntoViewIfNeeded();
        await shot('settings-lower');
        await page
          .locator('.editing-agent')
          .getByRole('button', { name: 'Skills', exact: true })
          .click();
        await shot('skills');
        for (const tab of ['Local', 'Enabled']) {
          await page
            .getByRole('dialog', { name: 'Skills', exact: true })
            .getByRole('button', { name: tab, exact: true })
            .click();
          await shot('skills-' + tab.toLowerCase());
        }
        await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
        break;
      case 'sidebar':
        await page.getByRole('button', { name: 'New chat', exact: true }).click();
        await shot('new');
        await page.getByRole('button', { name: 'New folder', exact: true }).click();
        await shot('folder-unavailable');
        await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
        await page.getByRole('button', { name: 'New chat', exact: true }).click();
        await page.getByRole('button', { name: 'New channel', exact: true }).click();
        await shot('channel');
        await page
          .getByRole('textbox', { name: 'Search channel agents', exact: true })
          .fill(agent.name);
        await shot('channel-search');
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Sidebar filters', exact: true }).click();
        await shot('filters');
        await page.getByRole('button', { name: 'Sidebar filters', exact: true }).click();
        await page.getByRole('button', { name: 'Edit sidebar tabs', exact: true }).click();
        await shot('edit-tabs');
        await page.getByRole('button', { name: 'Edit sidebar tabs', exact: true }).click();
        await page.locator('.agent-hit').filter({ hasText: agent.name }).click({ button: 'right' });
        await shot('context');
        await page.locator('.agent-hit').filter({ hasText: agent.name }).click();
        await page
          .locator('.sidebar-tabs')
          .getByRole('button', { name: /Unread/ })
          .click();
        await shot('unread');
        break;
      case 'left-rail':
        await page.getByRole('button', { name: 'More pages', exact: true }).click();
        await shot('more');
        await page.getByRole('button', { name: 'More pages', exact: true }).click();
        for (const name of [
          'Threads',
          'Workflows',
          'Schedule',
          'Usage',
          'Library',
          'Providers',
          'Marketplace',
        ]) {
          await nav(name);
          await shot(name.toLowerCase());
        }
        for (const name of ['CRM', 'Email', 'Credits']) {
          await page.getByRole('button', { name: 'More pages', exact: true }).click();
          await page.locator('.rail-dropdown').getByRole('button', { name, exact: true }).click();
          await shot(name.toLowerCase());
        }
        await page.getByRole('button', { name: 'Help and shortcuts', exact: true }).click();
        await shot('help');
        await page.getByRole('button', { name: 'Help and shortcuts', exact: true }).click();
        await nav('Threads');
        await page
          .getByRole('textbox', { name: 'Thread task', exact: true })
          .fill('Offline review thread');
        await page.getByRole('button', { name: 'Start thread', exact: true }).click();
        await page.getByPlaceholder('Message ' + agent.name + '…').waitFor();
        await shot('thread-created');
        break;
      default:
        throw new Error('Unknown section: ' + section);
    }
  }
  console.log(`Captured ${section}: ${records.filter((r) => r.section === section).length} states`);
} finally {
  writeFileSync(manifestPath, JSON.stringify(records, null, 2) + '\n');
  await browser.close();
}
