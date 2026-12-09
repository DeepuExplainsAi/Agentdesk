// Updates surface: check, stage, install and rollback must look like buttons (a visible edge or a
// filled background) at 100% and 125%. Measured from computed style on a fresh profile.
import { mkdirSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, openSettings } from './harness.mts';

const shots = 'artifacts/r19-21/screens';
mkdirSync(shots, { recursive: true });
const labels = ['check', 'stage', 'install', 'rollback'];
const password = randomBytes(18).toString('base64url');

async function measure(page: Page) {
  return page.evaluate((names) => {
    return names.map((name) => {
      const button = Array.from(document.querySelectorAll('button')).find(
        (b) => b.textContent?.trim().toLowerCase() === name,
      );
      if (!button) return { name, found: false, edge: false };
      const cs = getComputedStyle(button);
      const edge =
        (cs.borderTopStyle !== 'none' && parseFloat(cs.borderTopWidth) > 0) ||
        (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent');
      return { name, found: true, edge, border: cs.borderTopStyle, background: cs.backgroundColor };
    });
  }, labels);
}

const results: Record<string, unknown>[] = [];
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let failed = false;
try {
  browser = await chromium.launch(await chromiumOptions());
  for (const scale of [1, 1.25]) {
    const stack = await startStack();
    try {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: scale,
        extraHTTPHeaders: { Origin: stack.webUrl },
      });
      const page = await context.newPage();
      page.on('dialog', (d) => void d.accept());
      await page.goto(stack.webUrl, { waitUntil: 'domcontentloaded' });
      await page.getByLabel('Email').waitFor({ timeout: 90000 });
      await page.getByLabel('Email').fill('owner@example.test');
      await page.getByLabel('Password').fill(password);
      await page.getByRole('button', { name: 'Create owner' }).click();
      await page.waitForFunction(
        () => !document.body.innerText.includes('Create owner account'),
        null,
        { timeout: 60000 },
      );
      const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
      await welcome.waitFor({ timeout: 15000 }).then(
        () => welcome.click(),
        () => {},
      );
      await openSettings(page);
      await page.getByRole('button', { name: 'Updates' }).first().click();
      await page.getByRole('button', { name: 'check', exact: true }).waitFor({ timeout: 30000 });
      const rows = await measure(page);
      const tag = scale === 1 ? '100' : '125';
      await page.screenshot({ path: `${shots}/r20-7-updates-buttons-${tag}.png` });
      results.push({ scale, buttons: rows });
      if (rows.some((r: any) => !r.found || !r.edge)) failed = true;
      await context.close();
    } finally {
      await stack.stop();
    }
  }
} catch (error) {
  failed = true;
  console.log('ERROR: ' + (error as Error).message);
} finally {
  if (browser) await browser.close().catch(() => {});
}
writeFileSync(
  'artifacts/r19-21/notes/updates-buttons.json',
  JSON.stringify(results, null, 2) + '\n',
);
console.log(JSON.stringify(results, null, 2));
console.log(
  failed
    ? 'FAIL updates buttons have no edge'
    : 'PASS updates buttons have an edge at 100% and 125%',
);
process.exitCode = failed ? 1 : 0;
