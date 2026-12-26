// Batch 24f on-screen probes on the seeded thread (thread-seed.mts). Each probe prints PASS or FAIL
// with measured numbers and saves a screenshot under artifacts/r19-21/screens/.
// Usage: npx tsx scripts/r19-21/thread-probes.mts <tag> <probe-id> [probe-id ...]
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';
const ids = process.argv.slice(3);

// In-page code is a string (the __name note in memory.md applies to named inner functions).
const FOOTER_JS = String.raw`(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
  const side = document.querySelector('aside.sidebar');
  const footer = document.querySelector('.sidebar-footer');
  const composer = document.querySelector('form.composer');
  const promosInSidebar = Array.from(document.querySelectorAll('aside.sidebar .sidebar-promo')).filter((e) => e.getBoundingClientRect().width > 0).length;
  const out = { promosInSidebar, sidebarOpen: !!side && side.getBoundingClientRect().width > 0 };
  if (footer && composer && out.sidebarOpen) {
    const f = r(footer);
    const c = r(composer);
    const ox = Math.min(f.r, c.r) - Math.max(f.l, c.l);
    const oy = Math.min(f.b, c.b) - Math.max(f.t, c.t);
    out.overlapPx = ox > 0 && oy > 0 ? Math.round(ox) + 'x' + Math.round(oy) : 0;
  } else {
    out.overlapPx = 0;
  }
  return out;
})()`;

async function measure(page: Page) {
  return (await page.evaluate(FOOTER_JS)) as {
    promosInSidebar: number;
    sidebarOpen: boolean;
    overlapPx: number | string;
  };
}

const browser = await chromium.launch(await chromiumOptions());
let failures = 0;
const report = (id: string, pass: boolean, detail: string) => {
  if (!pass) failures++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id}: ${detail}`);
};
try {
  if (ids.length === 0 || ids.includes('footer-desk')) {
    const s = await openSeededThread(browser, { width: 1440, height: 900 });
    try {
      const m = await measure(s.page);
      await s.page.screenshot({ path: `artifacts/r19-21/screens/tp-footer-desk-${tag}.png` });
      report('footer-desk', m.promosInSidebar === 0, `install promos inside the sidebar: ${m.promosInSidebar}, expected 0`);
    } finally {
      await s.stop();
    }
  }
  if (ids.length === 0 || ids.includes('footer-phone')) {
    const s = await openSeededThread(browser, { width: 390, height: 844 });
    try {
      await s.page.getByRole('button', { name: 'Toggle sidebar' }).first().click();
      await s.page.waitForTimeout(800);
      const m = await measure(s.page);
      await s.page.screenshot({ path: `artifacts/r19-21/screens/tp-footer-phone-${tag}.png` });
      report('footer-phone', m.overlapPx === 0, `sidebar open at 390, footer over composer: ${m.overlapPx} (px, w x h), expected 0`);
    } finally {
      await s.stop();
    }
  }
} finally {
  await browser.close();
}
console.log(failures ? `FAIL thread probes: ${failures}` : 'PASS thread probes');
process.exitCode = failures ? 1 : 0;
