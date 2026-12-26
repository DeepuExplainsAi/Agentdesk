// Batch 24n B2: Local server settings > Routines, with no routines yet. The page must show one
// create control (not "New routine" and "Create Routine" for the same action), and that control's
// text must meet the 4.5:1 contrast standard. Runs at 1440x900 on the seeded path.
// Usage: npx tsx scripts/r19-21/batch24n-b2-routines.mts <tag>
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';

const MEASURE = `(() => {
  const CREATE = /^(New routine|Create Routine)$/;
  const buttons = Array.from(document.querySelectorAll('button')).filter((b) => {
    const r = b.getBoundingClientRect();
    return r.width > 0 && CREATE.test(b.textContent.trim());
  });
  const lum = (rgb) => {
    const [r, g, b] = rgb.map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const parse = (s) => (s.match(/[\\d.]+/g) || []).slice(0, 3).map(Number);
  const bgOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const c = getComputedStyle(e).backgroundColor;
      const m = c.match(/rgba?\\(([^)]+)\\)/);
      if (m && (m[1].split(',')[3] === undefined || Number(m[1].split(',')[3]) > 0.5)) return parse(c);
    }
    return [0, 0, 0];
  };
  const ratioOf = (target) => {
    const fg = parse(getComputedStyle(target).color);
    const bg = bgOf(target);
    const l1 = lum(fg), l2 = lum(bg);
    return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
  };
  const controls = buttons.map((b) => ({ name: b.textContent.trim(), ratio: ratioOf(b) }));
  return { createControls: buttons.length, controls };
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
    for (const label of ['Local server settings', 'Routines']) {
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
      await page.waitForTimeout(700);
    }
    const m = (await page.evaluate(MEASURE)) as any;
    await page.screenshot({ path: `artifacts/r19-21/screens/batch24n-b2-routines-${tag}.png` });
    const pass = m.createControls === 1 && m.controls.every((c: any) => c.ratio >= 4.5);
    if (!pass) failures++;
    console.log(
      `${pass ? 'PASS' : 'FAIL'} b2-routines: ${JSON.stringify(m)} (need exactly one create control and its text contrast >= 4.5:1)`,
    );
  } finally {
    await s.stop();
  }
} finally {
  await browser.close();
}
process.exitCode = failures ? 1 : 0;
