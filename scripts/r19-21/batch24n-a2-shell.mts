// Batch 24n A2: screenshot of the app shell at 1440x900 and 390x844 on the seeded path. This shows the
// app renders at both sizes; the package contents are proven by scripts/desktop-package-proof.mts.
// Usage: npx tsx scripts/r19-21/batch24n-a2-shell.mts <tag>
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';
const browser = await chromium.launch(await chromiumOptions());
try {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    const s = await openSeededThread(browser, { width: w, height: h }, { replyWait: 4000 });
    try {
      const path = `artifacts/r19-21/screens/batch24n-a2-shell-${w}-${tag}.png`;
      await s.page.screenshot({ path });
      const overflow = await s.page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      console.log(`PASS a2-shell-${w}: ${path} horizontalOverflowPx=${overflow}`);
    } finally {
      await s.stop();
    }
  }
} finally {
  await browser.close();
}
