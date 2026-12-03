/** Isolated optional-demo review fixtures; never points at a user's default workspace. */
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../server/chromium';
import { mkdirSync, writeFileSync } from 'node:fs';
const mode = process.argv[2] || 'schedule';
const base = process.env.AGENTDESK_PARITY_URL || 'http://127.0.0.1:3010';
const browser = await chromium.launch(await chromiumOptions());
const context = await browser.newContext({
  extraHTTPHeaders: { Origin: base },
  viewport: { width: 1440, height: 900 },
});
const page = await context.newPage();
const out = 'artifacts/parity-round4';
mkdirSync(out, { recursive: true });
async function api(command: string, input: unknown = {}) {
  await context.request.get(base + '/api/session');
  const r = await context.request.post(base + '/api/command', { data: { command, input } });
  if (!r.ok()) throw new Error(command + ': ' + (await r.text()));
  return (await r.json()).result;
}
async function shot(name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${mode}-${name}.png`, animations: 'disabled' });
}
async function nav(name: string) {
  await page
    .getByRole('navigation', { name: 'Pages', exact: true })
    .getByRole('button', { name, exact: true })
    .click();
}
try {
  let state = await api('workspace.snapshot');
  if (!state.agents.length) {
    await api('workspace.demo');
    state = await api('workspace.snapshot');
  }
  await page.goto(base);
  await page
    .locator('.agent-hit')
    .filter({ has: page.getByText(state.agents[0].name, { exact: true }) })
    .click();
  if (mode === 'core') {
    await shot('main-chat');
    await page.getByRole('button', { name: 'New chat', exact: true }).click();
    await shot('sidebar');
    await page
      .locator('.sidebar-menu')
      .getByRole('button', { name: /New agent/ })
      .click();
    await shot('new-agent');
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.locator('.agent-title').click();
    await shot('agent-settings');
    await page
      .locator('.editing-agent')
      .getByRole('button', { name: 'Skills', exact: true })
      .click();
    await shot('skills-dialog');
    await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
    await page.locator('.editing-agent .editor-title button').click();
    await page.locator('.model-picker').click();
    await shot('model-picker');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Add to prompt', exact: true }).click();
    await shot('composer-menu');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Open side panel', exact: true }).click();
    await page.getByRole('button', { name: 'Open Browser', exact: true }).click();
    await shot('browser-pane');
    await page.getByRole('button', { name: 'Close side panel', exact: true }).click();
    await navSettings('General');
    await shot('settings-general');
    await page.getByRole('button', { name: 'Local server settings', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Settings', exact: true })
      .getByRole('button', { name: 'Providers', exact: true })
      .click();
    await shot('providers');
  }
  if (mode === 'account') {
    await navSettings('Billing');
    await shot('billing');
    await page.getByRole('button', { name: 'Invite friends', exact: true }).click();
    await shot('invite-friends');
  }
  if (mode === 'integrations') {
    await page.getByRole('button', { name: 'More pages', exact: true }).click();
    await page.getByRole('button', { name: 'CRM', exact: true }).click();
    await shot('crm');
    await page.getByRole('button', { name: 'More pages', exact: true }).click();
    await page.getByRole('button', { name: 'Email', exact: true }).click();
    await shot('email');
    await page.getByRole('button', { name: 'More pages', exact: true }).click();
    await page.getByRole('button', { name: 'Credits', exact: true }).click();
    await shot('credits');
  }
  if (mode === 'server') {
    await page.getByRole('button', { name: 'Workspace settings', exact: true }).click();
    await page
      .locator('.server-menu')
      .getByRole('button', { name: 'Add a server', exact: true })
      .click();
    await shot('team');
    await page.getByRole('button', { name: 'Roles & access', exact: true }).click();
    await shot('roles');
    await page.getByRole('button', { name: 'Add a server · Coming soon', exact: true }).click();
    await shot('pricing');
  }
  if (mode === 'local') {
    await page.getByRole('button', { name: 'Workspace settings', exact: true }).click();
    await page.getByRole('button', { name: 'Server settings', exact: true }).click();
    for (const name of [
      'General',
      'Personality',
      'Agent defaults',
      'Browser profiles',
      'Sites',
      'Permissions',
      'Audit log',
      'Storage',
      'Remote desktop',
      'Import',
      'Transfer',
      'Experimental',
    ]) {
      await page.getByRole('button', { name, exact: true }).click();
      await shot(name.toLowerCase().replaceAll(' ', '-'));
    }
  }
  if (mode === 'terminal') {
    await page.getByRole('button', { name: 'Open side panel', exact: true }).click();
    await page.getByRole('button', { name: 'Open Terminal', exact: true }).click();
    await shot('pane');
  }
} finally {
  await browser.close();
}
async function navSettings(name: string) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name, exact: true }).click();
}
