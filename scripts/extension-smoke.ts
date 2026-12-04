import { chromium } from 'playwright-core';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'ad-extension-')),
  path = resolve('extension');
const ctx = await chromium.launchPersistentContext(dir, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${path}`, `--load-extension=${path}`],
});
try {
  const worker =
    ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 15000 }));
  const id = new URL(worker.url()).host;
  const page = await ctx.newPage();
  await page.goto(`chrome-extension://${id}/panel.html`);
  if ((await page.title()) !== 'AgentDesk companion') throw Error('Extension panel did not load');
  if (!(await page.getByRole('button', { name: 'Pair device' }).isVisible()))
    throw Error('Pairing form absent');
  console.log('Original unpacked extension service worker and side panel loaded headlessly.');
} finally {
  await ctx.close();
  rmSync(dir, { recursive: true, force: true });
}
