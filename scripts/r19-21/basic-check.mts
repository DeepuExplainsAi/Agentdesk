// Basic end-to-end check: a fresh browser profile opens the app, the page renders visible text,
// and a screenshot is written. Prints PASS or FAIL and sets the exit code.
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { mkdirSync } from 'node:fs';

const base = process.env.BASE_URL ?? 'http://127.0.0.1:3002';
const shots = 'artifacts/r19-21/screens';
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch(await chromiumOptions());
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: { Origin: base },
  });
  const page = await context.newPage();
  const response = await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => document.body.innerText.trim().length > 0, null, {
    timeout: 30000,
  });
  const text = (await page.innerText('body')).trim();
  await page.screenshot({ path: `${shots}/basic-check.png` });
  const ok = !!response && response.status() < 400 && text.length > 0;
  console.log(ok ? 'PASS basic-check: app renders on a fresh profile' : 'FAIL basic-check');
  console.log(`status=${response?.status()} visibleChars=${text.length} screenshot=${shots}/basic-check.png`);
  process.exitCode = ok ? 0 : 1;
} finally {
  await browser.close();
}
