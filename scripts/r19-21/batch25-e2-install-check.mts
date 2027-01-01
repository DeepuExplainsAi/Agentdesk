// Batch 25 E2: the phone and browser companion block (install button) collapses by default in Settings > General.
// Criteria: a closed <details> wraps the block; the install button is not visible until the block is opened;
// the collapsed block is at most 64 px tall. Usage: npx tsx scripts/r19-21/batch25-e2-install-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, openSettings } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-e2-install.md';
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
  await openSettings(page);
  await page.getByText('Phone and browser companion').first().waitFor({ timeout: 15000 });
  const m = (await page.evaluate(`(() => {
    const h = [...document.querySelectorAll('h3, summary')].find((e) => e.textContent.trim() === 'Phone and browser companion');
    const section = h ? h.closest('section, details') : null;
    const details = h ? h.closest('details') : null;
    const install = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Install workspace app');
    const visible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const box = section ? section.getBoundingClientRect() : null;
    return {
      found: !!section,
      hasDetails: !!details,
      open: details ? details.open : null,
      installVisible: visible(install),
      height: box ? Math.round(box.height) : null,
    };
  })()`)) as {
    found: boolean;
    hasDetails: boolean;
    open: boolean | null;
    installVisible: boolean;
    height: number | null;
  };
  say(`${width} ${tag} measure: ${JSON.stringify(m)}`);
  ok = m.found && m.hasDetails && m.open === false && !m.installVisible && (m.height ?? 999) <= 64;
  await page.screenshot({ path: `${shots}/batch25-e2-${width}-${tag}.png` });
  say(`${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(ok ? 0 : 1);
