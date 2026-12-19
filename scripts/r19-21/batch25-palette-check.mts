// Batch 25 shell 3.1 (palette): on the default theme, no green-tinted grey on any visible surface,
// and measured contrast of body, muted and disabled text is at least 4.5:1.
// A green-tinted grey: hue 80-170 degrees, saturation below 0.2, on a visible element's background or text.
// Usage: npx tsx scripts/r19-21/batch25-palette-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-palette.md';
mkdirSync(shots, { recursive: true });
mkdirSync('artifacts/r19-21/notes', { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};

// Runs in the page. Returns counts and contrast ratios.
const MEASURE = `(() => {
  const parse = (c) => {
    const m = c.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const hsl = ({ r, g, b }) => {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const l = (mx + mn) / 2;
    let h = 0, s = 0;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (mx === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    return { h, s, l };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const bgOf = (el) => {
    let n = el;
    while (n && n !== document.documentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0.5) return c;
      n = n.parentElement;
    }
    return parse(getComputedStyle(document.body).backgroundColor) || { r: 0, g: 0, b: 0, a: 1 };
  };
  let tinted = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    for (const c of [parse(cs.backgroundColor), parse(cs.color)]) {
      if (!c || c.a < 0.5) continue;
      const q = hsl(c);
      if (q.h >= 80 && q.h <= 170 && q.s < 0.2 && q.l > 0.05 && q.l < 0.95) {
        const key = c.r + ',' + c.g + ',' + c.b;
        if (!seen.has(key)) { seen.add(key); tinted.push({ rgb: key, cls: (el.className && el.className.baseVal === undefined ? String(el.className) : '').slice(0, 40), tag: el.tagName }); }
      }
    }
  }
  const pick = (sel, label) => {
    const el = [...document.querySelectorAll(sel)].find(visible);
    if (!el) return { label, found: false };
    const fg = parse(getComputedStyle(el).color);
    const bg = bgOf(el);
    return { label, found: true, ratio: Math.round(ratio(fg, bg) * 100) / 100, fg: [fg.r, fg.g, fg.b], bg: [bg.r, bg.g, bg.b] };
  };
  const disabled = [...document.querySelectorAll('button:disabled')].find(visible);
  let disabledRatio = null;
  if (disabled) {
    const fg = parse(getComputedStyle(disabled).color);
    const bg = bgOf(disabled);
    disabledRatio = Math.round(ratio(fg, bg) * 100) / 100;
  }
  return {
    tintedCount: tinted.length,
    tinted: tinted.slice(0, 12),
    body: pick('main span, main label, main p, main h2', 'body'),
    muted: pick('.muted, small, .soon-reason', 'muted'),
    disabled: disabledRatio === null ? { label: 'disabled', found: false } : { label: 'disabled', found: true, ratio: disabledRatio },
  };
})()`;

const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let ok = false;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl, { width, height });
  await page.waitForTimeout(800);
  const m = (await page.evaluate(MEASURE)) as any;
  say(`${width} ${tag} measure: ${JSON.stringify(m)}`);
  const contrastOk = [m.body, m.muted, m.disabled].every((x: any) => !x.found || x.ratio >= 4.5);
  ok = m.tintedCount === 0 && contrastOk;
  await page.screenshot({ path: `${shots}/batch25-palette-${width}-${tag}.png` });
  say(
    `${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'} (tinted greys ${m.tintedCount}; contrast >= 4.5 ${contrastOk})`,
  );
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message.split('\n')[0]}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(ok ? 0 : 1);
