// Batch 25 C3 (required fields): Change password, Create invitation link, Add MCP server.
// The browser blocks these submits when required fields are empty, and nothing visible happens.
// Pass: with the required fields empty the button is disabled and one reason sits beside it;
// with them filled it is enabled, and Create invitation link shows its link (a visible change).
// Usage: npx tsx scripts/r19-21/batch25-c3-required-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, openSettings } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-c3-required.md';
mkdirSync(shots, { recursive: true });
mkdirSync('artifacts/r19-21/notes', { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};

const stateOf = (page: Page, button: string, reason: string) =>
  page.evaluate(`(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === ${JSON.stringify(button)});
    const r = [...document.querySelectorAll('.soon-reason')].some((e) => e.textContent.trim() === ${JSON.stringify(reason)});
    return { found: !!b, disabled: b ? b.disabled : null, reason: r };
  })()`) as Promise<{ found: boolean; disabled: boolean | null; reason: boolean }>;

const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let allOk = true;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl, { width, height });
  const results: string[] = [];
  const check = (id: string, ok: boolean, detail: string) => {
    results.push(`${id}=${ok ? 'PASS' : 'FAIL'} (${detail})`);
    allOk = allOk && ok;
  };

  // Profile: Change password
  await openSettings(page);
  await page
    .locator('.settings-layout nav button')
    .filter({ hasText: /^Profile$/ })
    .first()
    .click({ timeout: 8000 });
  await page.waitForTimeout(400);
  const pw = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Change password', exact: true }) });
  const reasonPw = 'Enter your current and new password first.';
  const pwEmpty = await stateOf(page, 'Change password', reasonPw);
  check(
    'change-password-empty',
    pwEmpty.found && pwEmpty.disabled === true && pwEmpty.reason,
    JSON.stringify(pwEmpty),
  );
  await pw.locator('input[type="password"]').nth(0).fill('current-passphrase-1');
  await pw.locator('input[type="password"]').nth(1).fill('new-passphrase-22');
  await page.waitForTimeout(200);
  const pwFilled = await stateOf(page, 'Change password', reasonPw);
  check(
    'change-password-filled',
    pwFilled.found && pwFilled.disabled === false,
    JSON.stringify(pwFilled),
  );
  await page.screenshot({ path: `${shots}/batch25-c3-change-password-${width}-${tag}.png` });

  // Invitations: Create invitation link
  await page.goto(stack.webUrl);
  await page.waitForTimeout(1500);
  await openSettings(page);
  await page
    .locator('.settings-layout nav button')
    .filter({ hasText: /^Invitations$/ })
    .first()
    .click({ timeout: 8000 });
  await page.waitForTimeout(400);
  const inv = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Create invitation link', exact: true }) });
  const reasonInv = 'Enter an email address first.';
  const invEmpty = await stateOf(page, 'Create invitation link', reasonInv);
  check(
    'invite-empty',
    invEmpty.found && invEmpty.disabled === true && invEmpty.reason,
    JSON.stringify(invEmpty),
  );
  await inv.locator('input[type="email"]').fill('invitee@example.test');
  await page.waitForTimeout(200);
  const invFilled = await stateOf(page, 'Create invitation link', reasonInv);
  check(
    'invite-filled',
    invFilled.found && invFilled.disabled === false,
    JSON.stringify(invFilled),
  );
  await page.getByRole('button', { name: 'Create invitation link', exact: true }).first().click();
  await page.waitForTimeout(800);
  const linkShown = (await page
    .locator('input[readonly]')
    .evaluateAll((els) =>
      els.some((e) => (e as HTMLInputElement).value.includes('?invite=')),
    )) as boolean;
  check('invite-link-shown', linkShown, `link=${linkShown}`);
  await page.screenshot({ path: `${shots}/batch25-c3-invite-${width}-${tag}.png` });

  // Library: Add MCP server
  await page.goto(stack.webUrl);
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Library', exact: true }).first().click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'MCP servers', exact: true }).first().click();
  await page.waitForTimeout(800);
  const reasonMcp = 'Enter a name and an executable path first.';
  const mcpEmpty = await stateOf(page, 'Add MCP server', reasonMcp);
  check(
    'mcp-empty',
    mcpEmpty.found && mcpEmpty.disabled === true && mcpEmpty.reason,
    JSON.stringify(mcpEmpty),
  );
  const mcpForm = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Add MCP server', exact: true }) });
  await mcpForm.locator('input').nth(0).fill('Probe server');
  await mcpForm.locator('input').nth(1).fill('/usr/local/bin/node');
  await page.waitForTimeout(200);
  const mcpFilled = await stateOf(page, 'Add MCP server', reasonMcp);
  check('mcp-filled', mcpFilled.found && mcpFilled.disabled === false, JSON.stringify(mcpFilled));
  await page.screenshot({ path: `${shots}/batch25-c3-add-mcp-${width}-${tag}.png` });

  say(`${width} ${tag} ${results.join(' ; ')}`);
  say(`${width} ${tag} result: ${allOk ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message.split('\n')[0]}`);
  allOk = false;
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(allOk ? 0 : 1);
