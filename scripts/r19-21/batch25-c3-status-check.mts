// Batch 25 C3 (silent successes): each control must show a visible confirmation after it runs.
// Controls: Settings > General "Refresh operations" and "Save backup schedule"; Settings >
// Dynamic Island and Agent dock "Save surface preferences"; Library > MCP servers
// "Refresh MCP approvals". Pass: a role=status line with the expected text appears within 3 s.
// Usage: npx tsx scripts/r19-21/batch25-c3-status-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, openSettings } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-c3-status.md';
mkdirSync(shots, { recursive: true });
mkdirSync('artifacts/r19-21/notes', { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};

async function settingsSection(page: Page, section: string) {
  await openSettings(page);
  await page
    .locator('.settings-layout nav button')
    .filter({ hasText: new RegExp('^' + section + '$') })
    .first()
    .click({ timeout: 8000 });
  await page.waitForTimeout(400);
}

const statusTexts = (page: Page) =>
  page.evaluate(
    `[...document.querySelectorAll('[role="status"]')].map((e) => e.textContent.trim()).filter(Boolean)`,
  ) as Promise<string[]>;

type Case = {
  id: string;
  go: (page: Page) => Promise<void>;
  button: string;
  expect: string;
};

const cases: Case[] = [
  {
    id: 'refresh-operations',
    go: (p) => settingsSection(p, 'General'),
    button: 'Refresh operations',
    expect: 'Up to date',
  },
  {
    id: 'save-backup-schedule',
    go: (p) => settingsSection(p, 'General'),
    button: 'Save backup schedule',
    expect: 'Saved',
  },
  {
    id: 'save-dynamic-island',
    go: (p) => settingsSection(p, 'Dynamic Island'),
    button: 'Save surface preferences',
    expect: 'Saved',
  },
  {
    id: 'save-agent-dock',
    go: (p) => settingsSection(p, 'Agent dock'),
    button: 'Save surface preferences',
    expect: 'Saved',
  },
  {
    id: 'refresh-mcp-approvals',
    go: async (p) => {
      await p.getByRole('button', { name: 'Library', exact: true }).first().click();
      await p.waitForTimeout(800);
      await p.getByRole('button', { name: 'MCP servers', exact: true }).first().click();
      await p.waitForTimeout(800);
    },
    button: 'Refresh MCP approvals',
    expect: 'Up to date',
  },
];

const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let allOk = true;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl, { width, height });
  for (const c of cases) {
    await page.goto(stack.webUrl);
    await page.waitForTimeout(1500);
    let ok = false;
    let seen: string[] = [];
    try {
      await c.go(page);
      const btn = page.getByRole('button', { name: c.button, exact: true }).first();
      await btn.waitFor({ timeout: 10000 });
      await btn.click();
      const deadline = Date.now() + 3000;
      while (Date.now() < deadline) {
        seen = await statusTexts(page);
        if (seen.includes(c.expect)) {
          ok = true;
          break;
        }
        await page.waitForTimeout(150);
      }
      await page.screenshot({ path: `${shots}/batch25-c3-${c.id}-${width}-${tag}.png` });
    } catch (error) {
      say(`${width} ${tag} ${c.id} error: ${(error as Error).message.split('\n')[0]}`);
    }
    say(
      `${width} ${tag} ${c.id}: status=${JSON.stringify(seen)} expect=${c.expect} ${ok ? 'PASS' : 'FAIL'}`,
    );
    allOk = allOk && ok;
    await page;
  }
  say(`${width} ${tag} result: ${allOk ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message}`);
  allOk = false;
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(allOk ? 0 : 1);
