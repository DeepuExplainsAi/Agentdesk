/** Capture only generated/local demo content; never load source sheets in the app. */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromiumOptions } from '../server/chromium';
const browser = await chromium.launch(await chromiumOptions());
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const base = process.env.AGENTDESK_PARITY_URL || 'http://127.0.0.1:3003';
const dir = 'artifacts/parity';
mkdirSync(dir, { recursive: true });
const records: { screen: string; file: string }[] = [];
async function shot(name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(180);
  await page.screenshot({ path: `${dir}/${name}.png`, animations: 'disabled' });
  records.push({ screen: name, file: `${dir}/${name}.png` });
}
async function api(command: string, input: unknown = {}) {
  await context.request.get(base + '/api/session');
  const r = await context.request.post(base + '/api/command', { data: { command, input } });
  const data = await r.json();
  if (!r.ok()) throw new Error(data.error);
  return data.result;
}
async function nav(name: string) {
  await page
    .getByRole('navigation', { name: 'Pages', exact: true })
    .getByRole('button', { name, exact: true })
    .click();
}
try {
  await page.goto(base);
  await page.getByRole('heading', { name: 'Build your AI team.' }).waitFor();
  await shot('onboarding-team');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await shot('onboarding-language');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await shot('onboarding-sign-in');
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill('owner@example.test');
  await page.getByRole('button', { name: 'Send sign-in code', exact: true }).click();
  await shot('onboarding-sign-in-unavailable');
  await page.getByRole('button', { name: 'Continue on this computer', exact: true }).click();
  await page.getByRole('button', { name: 'Use free models', exact: false }).click();
  await shot('agent-create');
  const demo = await api('workspace.demo');
  const agent = demo.agents[0];
  await page.getByRole('button', { name: `Open ${agent.name}`, exact: true }).click();
  await shot('main-chat');
  await page.getByRole('button', { name: 'Workspace settings', exact: true }).click();
  await shot('server-menu');
  await page.getByRole('button', { name: 'Server layout', exact: false }).click();
  await shot('server-rail');
  await page.getByRole('button', { name: 'Sidebar filters', exact: true }).click();
  await shot('sidebar-filters');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'New chat', exact: true }).click();
  await shot('sidebar-new-menu');
  await page.keyboard.press('Escape');
  await page.locator('.agent-row').first().hover();
  await page.getByRole('button', { name: `Actions for ${agent.name}`, exact: true }).click();
  await shot('sidebar-context-menu');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Choose model', exact: true }).click();
  await shot('model-picker');
  await page.getByRole('button', { name: 'Choose model', exact: true }).click();
  await page.locator('.agent-title').click();
  await shot('agent-settings');
  await page.getByRole('button', { name: 'Change avatar', exact: true }).click();
  await shot('agent-avatar');
  await page.getByRole('button', { name: 'Change avatar', exact: true }).click();
  await page.locator('.editing-agent').getByRole('button', { name: 'Skills', exact: true }).click();
  await shot('agent-skills');
  for (const tab of ['Local', 'Enabled']) {
    await page
      .getByRole('dialog', { name: 'Skills', exact: true })
      .getByRole('button', { name: tab, exact: true })
      .click();
    await shot('agent-skills-' + tab.toLowerCase());
  }
  await page
    .getByRole('textbox', { name: 'Search skills', exact: true })
    .fill('no match in local workspace');
  await shot('agent-skills-empty-search');
  await page.getByRole('textbox', { name: 'Search skills', exact: true }).fill('');
  await page.getByRole('button', { name: 'Create skill', exact: true }).click();
  await shot('agent-skills-create');
  await page.getByRole('button', { name: 'Close dialog', exact: true }).last().click();
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await page.locator('.agent-title').click();
  await page
    .locator('.editing-agent')
    .getByRole('button', { name: 'Instructions', exact: true })
    .click();
  await shot('agent-instructions');
  await page.getByRole('button', { name: 'Close side panel', exact: true }).click();
  await page.getByRole('button', { name: 'Open side panel', exact: true }).click();
  await shot('side-panel-launcher');
  await page.getByRole('button', { name: 'Open Files', exact: true }).click();
  await shot('side-panel-files');
  await page.locator('.panel-tabs').getByRole('button', { name: 'Threads', exact: true }).click();
  await shot('side-panel-threads');
  await page.locator('.panel-tabs').getByRole('button', { name: 'Terminal', exact: true }).click();
  await shot('side-panel-terminal-unavailable');
  await page.locator('.panel-tabs').getByRole('button', { name: 'Browser', exact: true }).click();
  await shot('side-panel-browser-empty');
  await page.getByRole('button', { name: 'Close side panel', exact: true }).click();
  for (const name of [
    'Threads',
    'Schedule',
    'Workflows',
    'Usage',
    'Library',
    'Providers',
    'Marketplace',
  ]) {
    await nav(name);
    await shot('page-' + name.toLowerCase());
    if (name === 'Providers') {
      await page.getByRole('button', { name: /OpenRouter Local .env/ }).click();
      await shot('provider-openrouter');
    }
    if (name === 'Marketplace') {
      for (const tab of ['Agents', 'Skills']) {
        await page.locator('.marketplace-tabs').getByRole('button', { name: tab }).click();
        await shot('marketplace-' + tab.toLowerCase());
      }
    }
  }
  await nav('Agents');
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
      .getByRole('navigation', { name: 'Settings sections' })
      .getByRole('button', { name, exact: true })
      .click();
    await shot('settings-' + name.toLowerCase().replaceAll(' ', '-'));
  }
  await page.getByRole('button', { name: 'Local server settings', exact: false }).click();
  for (const name of [
    'General',
    'Providers',
    'Personality',
    'Agent defaults',
    'Memory',
    'Vault',
    'Browser profiles',
    'Routines',
    'Sites',
    'Members',
    'Storage',
    'Remote desktop',
    'Import',
    'Transfer',
    'Experimental',
  ]) {
    await page
      .getByRole('navigation', { name: 'Settings sections' })
      .getByRole('button', { name, exact: true })
      .click();
    await shot('local-' + name.toLowerCase().replaceAll(' ', '-'));
  }
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  for (const name of ['Email', 'CRM', 'Team', 'Credits']) {
    await page.getByRole('button', { name: 'More pages', exact: true }).click();
    await page
      .getByRole('navigation', { name: 'Pages' })
      .getByRole('button', { name, exact: true })
      .click();
    await shot('page-' + name.toLowerCase());
  }
  await nav('Agents');
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('mobile-chat');
  console.log(`Captured ${records.length} parity states in ${dir}`);
} finally {
  writeFileSync(`${dir}/captures.json`, JSON.stringify(records, null, 2) + '\n');
  await browser.close();
}
