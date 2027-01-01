// R20-7 visual check: each reachable surface at 100% (scale 1) and 125% (device scale 1.25).
// Measured, not only looked at: page horizontal overflow, and text that is clipped inside its box.
// Screenshots go to artifacts/r19-21/screens/ for a by-eye pass.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, openSettings } from './harness.mts';

// The owner password comes from the environment, never from the file. Unset: skip with one message.
const visualPassword = process.env.VISUAL_CHECK_PASSWORD ?? '';
if (!visualPassword) {
  console.log(
    'SKIP visual check: VISUAL_CHECK_PASSWORD is not set. Set it to a local test password and rerun.',
  );
  process.exit(0);
}

const shots = 'artifacts/r19-21/screens';
mkdirSync(shots, { recursive: true });
type Row = { surface: string; scale: number; pageOverflowPx: number; clipped: string[] };
const rows: Row[] = [];

async function measure(page: Page): Promise<Omit<Row, 'surface' | 'scale'>> {
  return page.evaluate(() => {
    const pageOverflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    const clipped: string[] = [];
    for (const el of Array.from(
      document.querySelectorAll<HTMLElement>('button, label, h1, h2, h3, span, p, small, a'),
    )) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || el.children.length > 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      if (
        el.scrollWidth > el.clientWidth + 2 &&
        cs.overflow !== 'visible' &&
        cs.textOverflow !== 'ellipsis'
      ) {
        clipped.push((el.textContent || '').trim().slice(0, 60));
      }
    }
    return { pageOverflowPx, clipped: clipped.slice(0, 12) };
  });
}

let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  browser = await chromium.launch(await chromiumOptions());
  for (const scale of [1, 1.25]) {
    const stack = await startStack(); // a fresh data dir and owner per scale
    try {
      const tag = scale === 1 ? '100' : '125';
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
      await page.getByLabel('Password').fill(visualPassword);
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
      await page.waitForTimeout(1500);
      const surfaces: [string, () => Promise<void>][] = [
        ['providers', async () => {}],
        [
          'provider-manager',
          async () => {
            await page
              .getByRole('button', { name: 'Command providers & accounts' })
              .first()
              .click();
            await page
              .getByRole('dialog', { name: 'Command provider manager' })
              .waitFor({ timeout: 30000 });
          },
        ],
        ['settings-general', () => openSettings(page)],
        [
          'settings-appearance',
          async () => {
            await openSettings(page);
            await page.getByRole('button', { name: 'Appearance' }).first().click();
          },
        ],
        [
          'settings-notifications',
          async () => {
            await openSettings(page);
            await page.getByRole('button', { name: 'Notifications' }).first().click();
          },
        ],
        [
          'settings-updates',
          async () => {
            await openSettings(page);
            await page.getByRole('button', { name: 'Updates' }).first().click();
          },
        ],
      ];
      for (const [name, open] of surfaces) {
        // Each surface starts from a fresh load, so an open overlay from the last one cannot cover it.
        if (!['providers', 'provider-manager'].includes(name)) {
          await page.goto(stack.webUrl, { waitUntil: 'domcontentloaded' });
          await page.waitForTimeout(2500);
        }
        await open();
        await page.waitForTimeout(800);
        await page.screenshot({ path: `${shots}/r20-7-${name}-${tag}.png` });
        rows.push({ surface: name, scale, ...(await measure(page)) });
      }
      await context.close();
    } finally {
      await stack.stop();
    }
  }
} catch (error) {
  console.log('FAILED: ' + (error as Error).message);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
}
writeFileSync('artifacts/r19-21/notes/r20-7-measure.json', JSON.stringify(rows, null, 2) + '\n');
console.log(JSON.stringify(rows, null, 2));
