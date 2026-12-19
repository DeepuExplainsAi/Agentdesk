// Batch 24n B4: the Marketplace category note reads "All categories are already showing." when the
// All category is selected. Opens Marketplace at 1440x900 on the seeded path and checks the visible note.
// Usage: npx tsx scripts/r19-21/batch24n-b4-copy.mts <tag>
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';
const en = JSON.parse(readFileSync('src/locales/en.json', 'utf8'));
const NOTE: string = en.soonAllShown;

const browser = await chromium.launch(await chromiumOptions());
let ok = false;
try {
  const s = await openSeededThread(browser, { width: 1440, height: 900 }, { replyWait: 4000 });
  try {
    await s.page.getByRole('button', { name: 'Marketplace', exact: true }).first().click();
    await s.page.waitForTimeout(1200);
    const note = s.page.locator('.market-category-toolbar .soon-reason');
    const visible = await note.isVisible().catch(() => false);
    const text = visible ? ((await note.textContent())?.trim() ?? '') : '';
    await s.page.screenshot({ path: `artifacts/r19-21/screens/batch24n-b4-copy-1440-${tag}.png` });
    ok = visible && text === NOTE && text === 'All categories are already showing.';
    console.log(`${ok ? 'PASS' : 'FAIL'} b4-copy-1440: visible=${visible} text="${text}"`);
  } finally {
    await s.stop();
  }
} finally {
  await browser.close();
}
process.exitCode = ok ? 0 : 1;
