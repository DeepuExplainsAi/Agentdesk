// Batch 24f item 3: measured contrast of the reason line under disabled controls (.soon-reason).
// Usage: npx tsx scripts/r19-21/soon-contrast.mts <tag>
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';
const JS = String.raw`(() => {
  const lum = (c) => {
    const srgb = c.startsWith('color(srgb');
    const m = c.match(/[\d.]+/g).map((v, i) => (srgb && i < 3 ? Number(v) * 255 : Number(v)));
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]);
  };
  const bgOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const bg = getComputedStyle(e).backgroundColor;
      const m = bg.match(/[\d.]+/g);
      if (m && (m.length < 4 || Number(m[3]) > 0.5)) return bg;
    }
    return 'rgb(0, 0, 0)';
  };
  const rows = [];
  for (const el of Array.from(document.querySelectorAll('.soon-reason'))) {
    const b = el.getBoundingClientRect();
    if (b.width === 0 || b.height === 0) continue;
    const fg = getComputedStyle(el).color;
    const bg = bgOf(el);
    const L1 = lum(fg), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    rows.push({ text: el.textContent.trim().slice(0, 40), fg, bg, ratio: Math.round(ratio * 100) / 100 });
  }
  return rows;
})()`;

const browser = await chromium.launch(await chromiumOptions());
try {
  const s = await openSeededThread(browser, { width: 1440, height: 900 });
  try {
    await s.page.getByRole('button', { name: /^Settings$/ }).first().click().catch(() => {});
    await s.page.waitForTimeout(800);
    const rows = (await s.page.evaluate(JS)) as { text: string; fg: string; bg: string; ratio: number }[];
    const min = rows.length ? Math.min(...rows.map((r) => r.ratio)) : 0;
    const pass = rows.length > 0 && min >= 7;
    console.log(`${pass ? 'PASS' : 'FAIL'} soon-reason contrast: min ${min}:1 over ${rows.length} reason lines, expected >= 7:1 (WCAG AAA, small text)`);
    console.log(JSON.stringify(rows.slice(0, 2)));
    process.exitCode = pass ? 0 : 1;
    await s.page.screenshot({ path: `artifacts/r19-21/screens/soon-reason-${tag}.png` });
  } finally {
    await s.stop();
  }
} finally {
  await browser.close();
}
