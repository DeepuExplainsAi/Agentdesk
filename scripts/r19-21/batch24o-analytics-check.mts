// Batch 24o item 7 on screen: Settings > General shows the stated send interval and the record of what was
// sent. This build has no send transport, so the record reads "Nothing has been sent." Seeded path, 1440x900.
// Usage: npx tsx scripts/r19-21/batch24o-analytics-check.mts <tag>
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';
const W = Number(process.env.VIEW_WIDTH || 1440);
const H = W === 390 ? 844 : 900;
const browser = await chromium.launch(await chromiumOptions());
let ok = false;
try {
  const s = await openSeededThread(browser, { width: W, height: H }, { replyWait: 4000 });
  try {
    const page = s.page;
    await page
      .getByRole('button', { name: /^Settings$/ })
      .first()
      .click();
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'General', exact: true }).first().click();
    await page.waitForTimeout(800);
    const record = page.locator('[data-testid="analytics-record"]');
    await record.waitFor({ timeout: 30000 });
    await record.scrollIntoViewIfNeeded();
    const text = (await record.textContent()) ?? '';
    const interval = text.includes('at most once per day per install');
    const none = text.includes('Nothing has been sent.');
    await record.screenshot({
      path: `artifacts/r19-21/screens/batch24o-analytics-record-${W}-${tag}.png`,
    });
    ok = interval && none;
    console.log(
      `${ok ? 'PASS' : 'FAIL'} batch24o item 7: interval=${interval} emptyRecord=${none} text="${text.trim().slice(0, 160)}"`,
    );
  } finally {
    await s.stop();
  }
} finally {
  await browser.close();
}
process.exitCode = ok ? 0 : 1;
