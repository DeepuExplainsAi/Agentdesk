// R21-13 on-screen check: the vault screen shows one line saying what is exposed and what is not.
// Opens the Vault on a fresh profile, finds the one exposure line, checks it is a single rendered
// line and names both sides, and screenshots the screen.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner } from './harness.mts';

const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/r21-13-vault-line.md';
mkdirSync(shots, { recursive: true });
const log: string[] = [];
const say = (line: string) => {
  log.push(line);
  console.log(line);
};
let ok = false;
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl);
  const opener = [
    page.getByRole('button', { name: /^Vault$/ }),
    page.getByRole('button', { name: /vault/i }),
    page.getByText('Vault', { exact: true }),
  ];
  if ((await opener[0].count()) === 0) {
    await page.getByRole('button', { name: 'More pages' }).first().click();
    await page.waitForTimeout(400);
  }
  let opened = false;
  for (const candidate of opener) {
    if (opened) break;
    if ((await candidate.count()) > 0) {
      await candidate.first().click();
      opened = true;
    }
  }
  if (!opened) {
    const names = await page.locator('button, [role="button"], a').evaluateAll((els) =>
      els
        .map((e) => (e.getAttribute('aria-label') || e.textContent || '').trim())
        .filter(Boolean)
        .slice(0, 80),
    );
    say('no Vault control found. Visible control names: ' + names.join(' | '));
  }
  await page.waitForTimeout(1500);
  const line = page.getByTestId('vault-exposure');
  const present = (await line.count()) > 0;
  say(`exposure line present: ${present}`);
  let text = '';
  let lines = 0;
  if (present) {
    text = (await line.innerText()).trim();
    const box = await line.boundingBox();
    const size = await line.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight) || 0);
    lines = size > 0 && box ? Math.round(box.height / size) : 0;
    say(`line text: "${text}"`);
    say(`rendered lines: ${lines}`);
  }
  await page.screenshot({ path: `${shots}/r21-13-vault-screen.png` });
  ok = present && lines === 1 && /exposed/i.test(text) && /not exposed/i.test(text);
} catch (error) {
  say(`error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  writeFileSync(notes, log.join('\n') + '\n');
}
console.log(ok ? 'PASS r21-13 vault line' : 'FAIL r21-13 vault line');
process.exit(ok ? 0 : 1);
