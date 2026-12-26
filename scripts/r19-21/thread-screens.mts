// Screenshots of a seeded thread at 1440x900 and 390x844, plus the boxes of the elements the
// batch 24e checks measure. Usage: npx tsx scripts/r19-21/thread-screens.mts <tag> [discover]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';
const discover = process.argv[3] === 'discover';
const shots = 'artifacts/r19-21/screens';
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch(await chromiumOptions());
try {
  for (const [name, viewport] of [
    ['desk', { width: 1440, height: 900 }],
    ['phone', { width: 390, height: 844 }],
  ] as const) {
    const seeded = await openSeededThread(browser, viewport);
    try {
      const page = seeded.page;
      await page.screenshot({ path: `${shots}/thread-${name}-${tag}.png` });
      if (discover) {
        const out = await page.evaluate(`(() => {
          const seen = [];
          for (const el of Array.from(document.querySelectorAll('[class]'))) {
            const cls = String(el.getAttribute('class') || '');
            if (!/install|context|toggle|composer|question|sidebar|estimate|message|growth/i.test(cls)) continue;
            const b = el.getBoundingClientRect();
            if (b.width === 0) continue;
            seen.push(el.tagName + '.' + cls.split(' ').slice(0, 3).join('.') + ' @' + Math.round(b.left) + ',' + Math.round(b.top) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
          }
          return seen.slice(0, 80);
        })()`);
        console.log(name + '\n' + (out as string[]).join('\n'));
      }
    } finally {
      await seeded.stop();
    }
  }
} finally {
  await browser.close();
}
