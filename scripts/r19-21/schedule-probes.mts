// Batch 24h item 2: the Schedule empty state sits in its own row, not on top of the month grid.
// Usage: npx tsx scripts/r19-21/schedule-probes.mts <tag> [sched-desk|sched-phone]
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';
const ids = process.argv.slice(3);

// In-page code is a string so the probe does not depend on how the bundler names inner functions.
const MEASURE_JS = String.raw`(() => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right) }; };
  const intro = document.querySelector('.schedule-page .schedule-intro');
  const grid = document.querySelector('.schedule-page .calendar-grid');
  const i = r(intro), g = r(grid);
  const overlap = i && g ? Math.max(0, Math.min(i.b, g.b) - Math.max(i.t, g.t)) * Math.max(0, Math.min(i.r, g.r) - Math.max(i.l, g.l)) : 0;
  const cells = Array.from(document.querySelectorAll('.schedule-page .calendar-grid > div'));
  const cellsUnderIntro = i ? cells.filter((c) => { const b = c.getBoundingClientRect(); return b.width > 0 && b.left < i.r && b.right > i.l && b.top < i.b && b.bottom > i.t; }).length : 0;
  return {
    intro: i, grid: g, gridPresent: !!g && g.b > g.t,
    overlapArea: overlap,
    cellsUnderIntro,
    introBg: intro ? getComputedStyle(intro).backgroundImage.slice(0, 60) : 'none',
  };
})()`;

type M = {
  intro: { t: number; b: number; l: number; r: number } | null;
  grid: { t: number; b: number } | null;
  gridPresent: boolean;
  overlapArea: number;
  cellsUnderIntro: number;
  introBg: string;
};

const browser = await chromium.launch(await chromiumOptions());
let failures = 0;
const run = async (name: 'desk' | 'phone', viewport: { width: number; height: number }) => {
  const s = await openSeededThread(browser, viewport, { replyWait: 6000 });
  try {
    // At 390 the sidebar opens over the rail; close it with its own close button.
    if (await s.page.locator('aside.sidebar.mobile-open').count()) {
      await s.page.locator('.sidebar-mobile-close').first().click().catch(() => {});
      await s.page.waitForTimeout(400);
    }
    await s.page.locator('.rail-more button').first().click();
    await s.page.locator('.rail-dropdown').getByRole('button', { name: 'Schedule', exact: true }).click();
    await s.page.waitForTimeout(1200);
    const m = (await s.page.evaluate(MEASURE_JS)) as M;
    await s.page.screenshot({ path: `artifacts/r19-21/screens/sched-${name}-${tag}.png` });
    const detail =
      `intro ${m.intro ? m.intro.t + '..' + m.intro.b + ' x ' + m.intro.l + '..' + m.intro.r : 'absent'}, ` +
      `grid ${m.gridPresent ? m.grid!.t + '..' + m.grid!.b : 'absent'}, ` +
      `intro over grid ${m.overlapArea}px2, grid cells under intro ${m.cellsUnderIntro}`;
    // Pass: the empty-state intro is on screen and no grid cell runs behind it.
    const pass = m.intro !== null && m.overlapArea === 0 && m.cellsUnderIntro === 0;
    if (!pass) failures++;
    console.log(`${pass ? 'PASS' : 'FAIL'} ${name === 'desk' ? 'sched-desk' : 'sched-phone'}: ${detail}`);
  } finally {
    await s.stop();
  }
};
try {
  if (ids.length === 0 || ids.includes('sched-desk')) await run('desk', { width: 1440, height: 900 });
  if (ids.length === 0 || ids.includes('sched-phone')) await run('phone', { width: 390, height: 844 });
} finally {
  await browser.close();
}
console.log(failures ? `FAIL schedule probes: ${failures}` : 'PASS schedule probes');
process.exitCode = failures ? 1 : 0;
