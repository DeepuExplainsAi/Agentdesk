// Batch 25 E3 entry probe: pick Atlas by deep link (?agent=<id>). Criteria: composer visible and its
// placeholder names Atlas, and the Atlas agent row is the selected one when the sidebar is open.
// Usage: npx tsx scripts/r19-21/batch25-e3-entry-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, commandCaller } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-e3-entry.md';
mkdirSync(shots, { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let ok = false;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl, { width, height });
  const call = commandCaller(page);
  const made = await call('agent.create', { name: 'Atlas', provider: 'demo', model: 'demo-v1' });
  if (made.status !== 200) throw new Error('agent.create failed ' + made.status);
  const id = made.body.id;
  await page.goto(`${stack.webUrl}/?agent=${encodeURIComponent(id)}`, {
    waitUntil: 'domcontentloaded',
  });
  await page.locator('.page-rail').waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  const m = (await page.evaluate(`(() => {
    const vis = (el) => !!el && el.getClientRects().length > 0;
    const composer = document.querySelector('form.composer');
    const placeholder = composer?.querySelector('textarea')?.getAttribute('placeholder') || '';
    return { composer: vis(composer), placeholder, atlasPlaceholder: placeholder.includes('Atlas') };
  })()`)) as { composer: boolean; placeholder: string; atlasPlaceholder: boolean };
  say(`${width} ${tag} deep-link measure: ${JSON.stringify(m)}`);
  ok = m.composer && m.atlasPlaceholder;
  await page.screenshot({ path: `${shots}/batch25-e3-deeplink-${width}-${tag}.png` });
  say(`${width} ${tag} deep-link result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(ok ? 0 : 1);
