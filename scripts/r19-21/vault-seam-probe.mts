// Batch 24h item 1: the Vault banner reads as one panel. The probe takes a 1440 screenshot of the
// Vault page on the seeded path, decodes it in a canvas, and compares the mean luminance of the
// rows just above and just below the exposure line, averaged over an empty banner strip.
// Usage: npx tsx scripts/r19-21/vault-seam-probe.mts <tag>
import { readFileSync } from 'node:fs';
import { chromium, type Browser } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';
const shot = `artifacts/r19-21/screens/vault-seam-${tag}.png`;
// Largest allowed step in mean luminance (0-255) across the seam. Above this the eye reads two panels.
const MAX_STEP = 2;
// The seam is measured as the largest step between adjacent 4-row bands in the banner (the eye reads it as a band edge).

// Runs in a blank page: decodes the screenshot and returns the seam numbers for a column strip.
const DECODE_JS = String.raw`(async (dataUrl, seamY, bannerTop, bannerBottom, x0, x1) => {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const lum = (y) => {
    let sum = 0;
    let n = 0;
    for (let x = x0; x <= x1; x++) {
      const d = ctx.getImageData(x, y, 1, 1).data;
      sum += 0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2];
      n++;
    }
    return sum / n;
  };
  const mean = (a, b) => {
    let s = 0;
    let n = 0;
    for (let y = a; y <= b; y++) { s += lum(y); n++; }
    return s / n;
  };
  const above = mean(bannerTop + 6, seamY - 6);
  const below = mean(seamY + 6, bannerBottom - 6);
  // Largest step between any two 4-row bands inside the banner, to catch a seam that is not at the exposure row.
  let maxBandStep = 0;
  let seamAt = -1;
  const bands = [];
  for (let y = bannerTop + 2; y + 4 <= bannerBottom - 2; y += 4) bands.push({ y, v: mean(y, y + 3) });
  for (let i = 1; i < bands.length; i++) {
    const d = Math.abs(bands[i].v - bands[i - 1].v);
    if (d > maxBandStep) { maxBandStep = d; seamAt = bands[i].y; }
  }
  return { above: Math.round(above * 10) / 10, below: Math.round(below * 10) / 10, step: Math.round(Math.abs(above - below) * 10) / 10, maxBandStep: Math.round(maxBandStep * 10) / 10, seamAt, width: img.width, height: img.height };
})`;

const browser = await chromium.launch(await chromiumOptions());
let failures = 0;
try {
  const s = await openSeededThread(browser, { width: 1440, height: 900 });
  try {
    await s.page.locator('.rail-more button').first().click();
    await s.page.locator('.rail-dropdown').getByRole('button', { name: 'Vault', exact: true }).click();
    await s.page.waitForTimeout(1200);
    const geo = (await s.page.evaluate(String.raw`(() => {
      const b = document.querySelector('.vault-banner').getBoundingClientRect();
      const e = document.querySelector('.vault-exposure').getBoundingClientRect();
      return { top: Math.round(b.top), bottom: Math.round(b.bottom), seam: Math.round(e.top), left: Math.round(b.left), right: Math.round(b.right) };
    })()`)) as { top: number; bottom: number; seam: number; left: number; right: number };
    await s.page.screenshot({ path: shot });
    const dataUrl = 'data:image/png;base64,' + readFileSync(shot).toString('base64');
    // Empty banner strip: right of the title and exposure text, left of the badge.
    const x0 = 1000;
    const x1 = 1200;
    const page = await browser.newPage();
    const r = (await page.evaluate(`(${DECODE_JS})(${JSON.stringify(dataUrl)}, ${geo.seam}, ${geo.top}, ${geo.bottom}, ${x0}, ${x1})`)) as {
      above: number; below: number; step: number; maxBandStep: number; seamAt: number; width: number; height: number;
    };
    await page.close();
    const pass = r.maxBandStep <= MAX_STEP;
    if (!pass) failures++;
    console.log(
      `${pass ? 'PASS' : 'FAIL'} vault banner seam: largest band step ${r.maxBandStep} at y ${r.seamAt} (max ${MAX_STEP}); ` +
        `above and below the exposure line ${r.above} and ${r.below} (step ${r.step}); ` +
        `banner ${geo.top}..${geo.bottom}, seam at ${geo.seam}, strip x ${x0}..${x1}, screenshot ${r.width}x${r.height}`,
    );
  } finally {
    await s.stop();
  }
} finally {
  await browser.close();
}
console.log(failures ? `FAIL vault seam: ${failures}` : 'PASS vault seam');
process.exitCode = failures ? 1 : 0;
