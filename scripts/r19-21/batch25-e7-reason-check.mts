// Batch 25 E7: disabled-reason text (.soon-reason) is raised one step: minimum ratio at least 6.5:1 against its effective background
// (the 4.5:1 AA floor already passes at 5.75:1 before this row, so 6.5:1 is this row's one-step target, not a standard).
// Colors are resolved through a canvas so color-mix() values compare as sRGB. Records the minimum ratio.
// Usage: npx tsx scripts/r19-21/batch25-e7-reason-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, openSettings } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-e7-reason.md';
mkdirSync(shots, { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let ok = false;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl, { width, height });
  await openSettings(page);
  await page.waitForTimeout(800);
  const m = (await page.evaluate(`(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1; canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const rgb = (css) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
    const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const bg = getComputedStyle(e).backgroundColor; if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg; } return '#191919'; };
    const items = [...document.querySelectorAll('.soon-reason')].filter((e) => e.getClientRects().length > 0);
    const rows = items.map((e) => ({ text: e.textContent.trim().slice(0, 30), ratio: Math.round(ratio(rgb(getComputedStyle(e).color), rgb(bgOf(e))) * 100) / 100 }));
    const min = rows.reduce((a, r) => (r.ratio < a ? r.ratio : a), Infinity);
    return { count: rows.length, min: rows.length ? min : null, worst: rows.sort((a, b) => a.ratio - b.ratio).slice(0, 2) };
  })()`)) as { count: number; min: number | null; worst: { text: string; ratio: number }[] };
  say(`${width} ${tag} measure: ${JSON.stringify(m)}`);
  ok = m.count > 0 && m.min !== null && m.min >= 6.5;
  await page.screenshot({ path: `${shots}/batch25-e7-${width}-${tag}.png` });
  say(`${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(ok ? 0 : 1);
