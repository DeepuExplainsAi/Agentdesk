// Batch 24o item 2: a server that stops mid-call shows one plain sentence on screen and writes exactly
// one mcp.failure line to the app log (the API process stdout). Fresh stack, owner made through the
// first-run form, server added on the Library page with the fixture in --exit-mid mode, then listed.
// Usage: npx tsx scripts/r19-21/batch24o-mcp-failure-check.mts <tag>
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner } from './harness.mts';

const tag = process.argv[2] || 'run';
const W = Number(process.env.VIEW_WIDTH || 1440);
const H = W === 390 ? 844 : 900;
const SENTENCE = 'MCP process ended before responding';
const FIXTURE = resolve('tests/fixtures/mcp-server.mjs');
const browser = await chromium.launch(await chromiumOptions());
const stack = await startStack();
let ok = false;
try {
  const { page } = await freshOwner(browser, stack.webUrl, { width: W, height: H });
  await page.getByRole('button', { name: 'Library', exact: true }).first().click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'MCP servers', exact: true }).first().click();
  await page.waitForTimeout(800);
  await page.getByLabel('MCP server name').fill('Stops');
  await page.getByLabel('Absolute executable path').fill(process.execPath);
  await page.getByLabel('Arguments JSON array').fill(JSON.stringify([FIXTURE, '--exit-mid']));
  await page.getByRole('button', { name: 'Add MCP server', exact: true }).click();
  await page.getByRole('button', { name: 'List tools for Stops' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'List tools for Stops' }).click();
  await page.getByText(SENTENCE, { exact: false }).first().waitFor({ timeout: 30000 });
  const sentenceShown = (await page.getByText(SENTENCE, { exact: false }).count()) > 0;
  await page.screenshot({ path: `artifacts/r19-21/screens/batch24o-mcp-failure-${W}-${tag}.png` });
  await page.waitForTimeout(300);
  const lines = stack
    .apiLog()
    .split('\n')
    .filter((l) => l.includes('"event":"mcp.failure"'));
  const reasonExit = lines.length === 1 && lines[0].includes('"reason":"exit"');
  ok = sentenceShown && reasonExit;
  console.log(
    `${ok ? 'PASS' : 'FAIL'} mcp-failure: sentenceOnScreen=${sentenceShown} logLines=${lines.length} ${lines[0] ?? ''}`,
  );
} finally {
  await browser.close();
  await stack.stop();
}
process.exitCode = ok ? 0 : 1;
