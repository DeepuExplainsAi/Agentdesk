// Batch 24o item 1: on the Library page, MCP servers tab, a server can be tested before it is added.
// Fills the add form with the offline fixture server, presses "Test before adding", and checks that the
// tool names appear on screen and that no server was saved. Seeded path, 1440x900 and 390x844.
// Usage: npx tsx scripts/r19-21/batch24o-mcp-probe-check.mts <tag>
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';
const FIXTURE = resolve('tests/fixtures/mcp-server.mjs');
const browser = await chromium.launch(await chromiumOptions());
let failures = 0;
try {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    const s = await openSeededThread(browser, { width: w, height: h }, { replyWait: 4000 });
    try {
      const page = s.page;
      await page.getByRole('button', { name: 'Library', exact: true }).first().click();
      await page.waitForTimeout(800);
      await page.getByRole('button', { name: 'MCP servers', exact: true }).first().click();
      await page.waitForTimeout(800);
      await page.getByLabel('MCP server name').fill('Fixture');
      await page.getByLabel('Absolute executable path').fill(process.execPath);
      await page.getByLabel('Arguments JSON array').fill(JSON.stringify([FIXTURE]));
      await page.getByRole('button', { name: 'Test before adding', exact: true }).click();
      const status = page
        .locator('[role="status"]')
        .filter({ hasText: 'Tools this server reports' });
      await status.waitFor({ timeout: 30000 });
      const shown = (await status.textContent()) ?? '';
      const hasEcho = shown.includes('echo');
      const saved = await page.getByRole('heading', { name: 'Fixture', exact: true }).count();
      await page.screenshot({
        path: `artifacts/r19-21/screens/batch24o-mcp-probe-${w}-${tag}.png`,
      });
      const pass = hasEcho && saved === 0;
      if (!pass) failures++;
      console.log(
        `${pass ? 'PASS' : 'FAIL'} mcp-probe-${w}: names listed=${hasEcho} savedServers=${saved} text="${shown.trim().slice(0, 120)}"`,
      );
    } finally {
      await s.stop();
    }
  }
} finally {
  await browser.close();
}
console.log(failures ? `FAIL batch24o item 1: ${failures}` : 'PASS batch24o item 1');
process.exitCode = failures ? 1 : 0;
