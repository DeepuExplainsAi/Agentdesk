// R19-6 on-screen check: the Settings opt-in control, its state, and nothing leaving before opt-in.
// Fresh data dir, fresh profile, disposable ports. Before opt-in: the account count is zero, there is
// no install id, and the screen says off. After opt-in: the screen says on, shows one line that no
// transport is configured, and nothing is sent (no transport exists to send through).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, commandCaller, openSettings } from './harness.mts';

const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/r19-6-onscreen.md';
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
  say(`stack: api and web on their own disposable ports (web ${stack.web})`);
  browser = await chromium.launch(await chromiumOptions());
  const { context, page } = await freshOwner(browser, stack.webUrl);
  say('fresh profile: owner created');
  const call = commandCaller(page);
  await openSettings(page);
  const block = page.getByTestId('analytics-settings');
  await block.waitFor({ timeout: 20000 });
  await block.scrollIntoViewIfNeeded();
  const before = await call('analytics.status', {});
  await page.screenshot({ path: `${shots}/r19-6-before-optin.png` });
  const beforeText = await block.innerText();
  say(`before opt-in: screen says "${beforeText.split('\n').join(' | ')}"`);
  say(
    `before opt-in: server status optIn=${before.body.optIn} productNumber=${before.body.productNumber} transport=${before.body.transport}`,
  );
  const nothingYet =
    before.body.optIn === false &&
    before.body.installId === undefined &&
    before.body.productNumber === 0;
  await block.getByRole('checkbox').check();
  await page.getByText('On. One random install id', { exact: false }).waitFor({ timeout: 15000 });
  await block.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${shots}/r19-6-after-optin.png` });
  const afterText = await block.innerText();
  say(`after opt-in: screen says "${afterText.split('\n').join(' | ')}"`);
  const after = await call('analytics.status', {});
  say(`after opt-in: server status optIn=${after.body.optIn} transport=${after.body.transport}`);
  const oneLine = afterText.includes(
    'No transport is configured on this install, so nothing leaves this app.',
  );
  const noSentClaim = !/\bsent\b/i.test(
    afterText.replace('nothing is sent', '').replace('Nothing is stored or sent', ''),
  );
  void context;
  ok =
    nothingYet &&
    after.body.optIn === true &&
    oneLine &&
    after.body.transport === 'not configured' &&
    noSentClaim;
} catch (error) {
  say('FAILED: ' + (error as Error).message);
} finally {
  if (browser) await browser.close().catch(() => {});
  await stack.stop();
}
writeFileSync(
  notes,
  `# R19-6 on-screen check\n\nRun: npx tsx scripts/r19-21/r19-6-check.mts\n\n${log.map((l) => '- ' + l).join('\n')}\n\nResult: ${ok ? 'PASS' : 'FAIL'}\n`,
);
console.log(ok ? 'PASS r19-6 on-screen' : 'FAIL r19-6 on-screen');
process.exitCode = ok ? 0 : 1;
