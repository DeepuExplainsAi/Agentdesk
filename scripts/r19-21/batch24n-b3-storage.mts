// Batch 24n B3: Local server settings > Storage. The storage maintenance block must be padded: each
// line or heading below the first sits at least 8px (--size-8px) below the one before it.
// Runs at 1440x900 on the seeded path.
// Usage: npx tsx scripts/r19-21/batch24n-b3-storage.mts <tag>
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';

const MEASURE = `(() => {
  const section = Array.from(document.querySelectorAll('section')).find((s) => {
    const h = s.querySelector('h2');
    return h && h.textContent.trim() === 'Storage maintenance';
  });
  if (!section) return { ok: false, reason: 'no Storage maintenance section' };
  const kids = Array.from(section.children).filter((el) => el.getBoundingClientRect().height > 0);
  const gaps = [];
  // Side-by-side buttons share a row and are not stacked lines; only stacked neighbours are measured.
  for (let i = 1; i < kids.length; i++) {
    const prev = kids[i - 1].getBoundingClientRect();
    const cur = kids[i].getBoundingClientRect();
    if (Math.abs(cur.top - prev.top) < 2) continue;
    gaps.push(Math.round(cur.top - prev.bottom));
  }
  return { ok: true, blocks: kids.length, minGapPx: gaps.length ? Math.min(...gaps) : null, gapsPx: gaps };
})()`;

const browser = await chromium.launch(await chromiumOptions());
let failures = 0;
try {
  const s = await openSeededThread(browser, { width: 1440, height: 900 }, { replyWait: 4000 });
  const page: Page = s.page;
  try {
    await page
      .getByRole('button', { name: /^Settings$/ })
      .first()
      .click();
    await page.waitForTimeout(800);
    for (const label of ['Local server settings', 'Storage']) {
      const clicked = await page.evaluate((name) => {
        const hit = Array.from(document.querySelectorAll('button')).find((b) => {
          const r = b.getBoundingClientRect();
          return b.textContent.trim() === name && r.left >= 60 && r.right <= 340 && r.width > 0;
        });
        if (!hit) return false;
        hit.click();
        return true;
      }, label);
      if (!clicked) throw new Error('settings nav item not found: ' + label);
      await page.waitForTimeout(900);
    }
    const m = (await page.evaluate(MEASURE)) as any;
    await page.screenshot({ path: `artifacts/r19-21/screens/batch24n-b3-storage-${tag}.png` });
    const pass = m.ok && m.minGapPx !== null && m.minGapPx >= 8;
    if (!pass) failures++;
    console.log(
      `${pass ? 'PASS' : 'FAIL'} b3-storage: ${JSON.stringify(m)} (need every block below the first at least 8px under the one before)`,
    );
  } finally {
    await s.stop();
  }
} finally {
  await browser.close();
}
process.exitCode = failures ? 1 : 0;
