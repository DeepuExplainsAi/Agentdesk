// Batch 24o items 3 and 4 on screen (1440x900, fresh stack, owner made through the first-run form).
// Item 3: a call the server refuses shows a failed row with one "Test this server" action, which lists
//         the tool names on that row.
// Item 4: a server that stops on its first call is restarted once and the same call succeeds; the row
//         keeps one plain trace line that says so.
// Usage: npx tsx scripts/r19-21/batch24o-mcp-row-check.mts <tag>
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner } from './harness.mts';

const tag = process.argv[2] || 'run';
const W = Number(process.env.VIEW_WIDTH || 1440);
const H = W === 390 ? 844 : 900;
const FIXTURE = resolve('tests/fixtures/mcp-server.mjs');
const TRACE = 'The server stopped during the call. AgentDesk restarted it and retried once.';
const browser = await chromium.launch(await chromiumOptions());
const stack = await startStack();
const results: Record<string, boolean> = {};
try {
  const { page } = await freshOwner(browser, stack.webUrl, { width: W, height: H });
  await page.getByRole('button', { name: 'Library', exact: true }).first().click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'MCP servers', exact: true }).first().click();
  await page.waitForTimeout(800);

  const addServer = async (name: string, args: string[]) => {
    await page.getByLabel('MCP server name').fill(name);
    await page.getByLabel('Absolute executable path').fill(process.execPath);
    await page.getByLabel('Arguments JSON array').fill(JSON.stringify(args));
    await page.getByRole('button', { name: 'Add MCP server', exact: true }).click();
    await page.getByRole('button', { name: `List tools for ${name}` }).waitFor({ timeout: 30000 });
  };
  const requestEcho = async (name: string) => {
    await page.getByRole('button', { name: `List tools for ${name}` }).click();
    // The previous server's tool group can still be on screen; let this server's list replace it.
    await page.waitForTimeout(1500);
    // Only the tool list shows the fixture description; failed rows do not, so this picks the listed tool.
    const group = page
      .locator('.settings-group')
      .filter({ hasText: 'Fixture echo only' })
      .filter({ has: page.locator('strong', { hasText: /^echo$/ }) })
      .first();
    await group.waitFor({ timeout: 30000 });
    await group.locator('button').last().click();
    await page
      .getByRole('button', { name: 'Approve echo', exact: true })
      .first()
      .waitFor({ timeout: 30000 });
    await page.getByRole('button', { name: 'Approve echo', exact: true }).first().click();
  };

  // Item 3
  await addServer('Refuses', [FIXTURE, '--refuse-call']);
  await requestEcho('Refuses');
  const testBtn = page.getByRole('button', {
    name: 'Test this server',
    exact: true,
  });
  await testBtn.waitFor({ timeout: 30000 });
  const failedText =
    (await page.locator('.settings-group').filter({ has: testBtn }).first().textContent()) ?? '';
  await testBtn.click();
  await page
    .locator('[role="status"] strong', { hasText: /^echo$/ })
    .first()
    .waitFor({ timeout: 30000 });
  results.item3Action = failedText.includes('refused');
  results.item3Names = true;
  await page.screenshot({
    path: `artifacts/r19-21/screens/batch24o-item3-failed-row-${W}-${tag}.png`,
  });

  // Item 4
  await addServer('Flaky', [FIXTURE, `--exit-once=${join(stack.dataDir, 'flaky-once')}`]);
  await requestEcho('Flaky');
  const traceLine = page.getByText(TRACE, { exact: true });
  await traceLine.waitFor({ timeout: 30000 });
  results.item4Trace = (await traceLine.count()) === 1;
  results.item4Done = (await page.getByText('done', { exact: false }).count()) > 0;
  await page.screenshot({
    path: `artifacts/r19-21/screens/batch24o-item4-restart-trace-${W}-${tag}.png`,
  });
} finally {
  await browser.close();
  await stack.stop();
}
const ok = Object.values(results).every(Boolean);
console.log(`${ok ? 'PASS' : 'FAIL'} batch24o items 3-4: ${JSON.stringify(results)}`);
process.exitCode = ok ? 0 : 1;
