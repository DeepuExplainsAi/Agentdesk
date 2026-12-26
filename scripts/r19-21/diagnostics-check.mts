// R21-12 on-screen check: the Export diagnostics button and the one-turn view, on a fresh profile.
// Clicks export and captures the browser download. Checks it is a zip, screenshots the panel, then
// opens the one-turn view on a profile with no turns yet and screenshots that too.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, openSettings } from './harness.mts';

const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/r21-12-onscreen.md';
mkdirSync(shots, { recursive: true });
const log: string[] = [];
const say = (line: string) => {
  log.push(line);
  console.log(line);
};
let ok = false;
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  say(`stack: api and web on disposable ports (web ${stack.web})`);
  browser = await chromium.launch(await chromiumOptions());
  const { context, page } = await freshOwner(browser, stack.webUrl);
  say('fresh profile: owner created');
  await openSettings(page);
  const panel = page.getByTestId('diagnostics-panel');
  await panel.waitFor({ timeout: 20000 });
  await panel.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${shots}/r21-12-diagnostics-panel.png` });
  say(`panel text: "${(await panel.innerText()).split('\n').join(' | ')}"`);

  const downloadPromise = page.waitForEvent('download', { timeout: 30000 });
  await panel.getByRole('button', { name: 'Export diagnostics' }).click();
  const download = await downloadPromise;
  const file = `${shots}/r21-12-export-download.zip`;
  await download.saveAs(file);
  const bytes = readFileSync(file);
  const isZip = bytes.subarray(0, 2).toString('latin1') === 'PK';
  const name = download.suggestedFilename();
  say(`export: file "${name}", ${bytes.length} bytes, zip header ${isZip ? 'yes' : 'no'}`);

  await panel.getByRole('button', { name: 'Last turn steps' }).click();
  const empty = await panel.getByText('No turn has run on this install yet.').isVisible();
  await panel.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${shots}/r21-12-one-turn-view.png` });
  say(`one-turn view on a profile with no turns: empty-state shown ${empty ? 'yes' : 'no'}`);

  ok = isZip && name.endsWith('.zip') && bytes.length > 0 && empty;
  void context;
} catch (error) {
  say(`error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  writeFileSync(notes, log.join('\n') + '\n');
}
console.log(ok ? 'PASS r21-12 on-screen' : 'FAIL r21-12 on-screen');
process.exit(ok ? 0 : 1);
