/** Isolated optional-demo review fixtures; never points at a user's default workspace. */
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../server/chromium';
import { mkdirSync, writeFileSync } from 'node:fs';
const mode = process.argv[2] || 'schedule';
const base = process.env.AGENTDESK_PARITY_URL || 'http://127.0.0.1:3008';
const browser = await chromium.launch(await chromiumOptions());
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const out = 'artifacts/parity-round3';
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
  await page.getByRole('button', { name: `Open ${state.agents[0].name}`, exact: true }).click();
  if (mode === 'schedule') {
    for (const r of state.routines) await api('routine.delete', { id: r.id });
    await nav('Schedule');
    await shot('calendar');
    await page.getByRole('button', { name: 'New routine', exact: true }).count();
    await page.getByRole('button', { name: 'Create Routine', exact: true }).click();
    await shot('routine-form');
  }
  if (mode === 'workflows') {
    for (const w of state.workflows) await api('workflow.delete', { id: w.id });
    await page.reload();
    await nav('Workflows');
    await shot('templates');
    await page.getByRole('button', { name: 'Create a workflow', exact: true }).click();
    await shot('blank');
    await page.getByRole('button', { name: 'Use a starter flow', exact: true }).click();
    await shot('canvas');
  }
  if (mode === 'chat') {
    for (const m of state.messages.filter((m: any) => m.pinned))
      await api('message.pin', { id: m.id, pinned: false });
    await page.getByRole('button', { name: 'Pinned messages', exact: true }).click();
    await shot('pins-empty');
    await page.getByRole('button', { name: 'Close pinned messages', exact: true }).click();
    await page.locator('.message.assistant').first().hover();
    await page.getByRole('button', { name: 'Pin message', exact: true }).first().click();
    await page.getByRole('button', { name: 'Pinned messages', exact: true }).click();
    await shot('pins-filled');
  }
  if (mode === 'models') {
    await page.getByRole('button', { name: 'Choose model', exact: true }).click();
    await shot('model-picker');
    await page.getByRole('button', { name: 'Browse OpenRouter models', exact: true }).click();
    await shot('model-unconfigured');
    await page.getByRole('button', { name: 'Close model picker', exact: true }).click();
    await nav('Providers');
    await shot('providers');
    await page.getByRole('button', { name: 'Configure OpenRouter', exact: true }).count();
  }
  if (mode === 'timeline') {
    await api('message.send', {
      agentId: state.agents[0].id,
      clientMessageId: crypto.randomUUID(),
      text: 'Attachment review fixture',
      attachments: [{ name: 'notes.txt', size: 5, content: 'data:text/plain;base64,aGVsbG8=' }],
    });
    await shot('attachment');
    await page.getByRole('button', { name: 'Run details', exact: true }).last().click();
    await shot('delivery-details');
  }
  if (mode === 'browser') {
    for (const t of state.browserTabs) await api('browser.close', { id: t.id });
    await page.getByRole('button', { name: 'Open side panel', exact: true }).click();
    await page.getByRole('button', { name: 'Open Browser', exact: true }).click();
    await page.getByRole('button', { name: 'Expand browser', exact: true }).click();
    await shot('fullscreen-empty');
    await page
      .getByRole('textbox', { name: 'Browser address', exact: true })
      .fill('agentdesk://welcome');
    await page.getByRole('button', { name: 'Go to address', exact: true }).click();
    await page
      .getByRole('img', { name: 'Live Chromium page screenshot. Click to interact.', exact: true })
      .waitFor();
    await page.waitForFunction(() =>
      document.querySelector('.browser-footer')?.textContent?.includes('Snapshot view'),
    );
    const takeover = page.getByRole('button', { name: 'Take over', exact: true });
    if (await takeover.count()) await takeover.click();
    await page.getByRole('button', { name: 'Return to agent', exact: true }).waitFor();
    await shot('takeover');
  }
} finally {
  await browser.close();
}
