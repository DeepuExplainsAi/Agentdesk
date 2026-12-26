// Batch 25 K3: the Network page lists the requests this app sends, and its polling switch gates the timed ones.
// Phase A (on): the page lists the heartbeat, and the Providers page sends runner.status on its 2 s timer.
// Phase B (off): one idle minute on the Providers page sends no /api request, and the Network list is empty.
// Usage: npx tsx scripts/r19-21/batch25-k3-network-check.mts <tag>
import { randomBytes } from 'node:crypto';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack } from './harness.mts';

const tag = process.argv[2] || 'run';
const browser = await chromium.launch(await chromiumOptions());
let failures = 0;
const report = (id: string, ok: boolean, detail: string) => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: ${detail}`);
};
const runs = [
  ['1440', { width: 1440, height: 900 }],
  ['390', { width: 390, height: 844 }],
] as const;

async function closeModals(page: Page) {
  if ((await page.locator('.modal-overlay').count()) === 0) return;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  if ((await page.locator('.modal-overlay').count()) > 0)
    await page
      .locator('.modal-overlay')
      .getByRole('button', { name: /^Close$/ })
      .first()
      .click();
  await page.locator('.modal-overlay').waitFor({ state: 'detached', timeout: 5000 });
}

async function openNetwork(page: Page) {
  await closeModals(page);
  await page.getByRole('button', { name: 'More pages', exact: true }).click();
  await page.getByRole('button', { name: 'Network', exact: true }).click();
  await page.getByRole('heading', { name: 'Network', exact: true }).waitFor({ timeout: 15000 });
}

for (const [label, viewport] of runs) {
  const stack = await startStack({});
  try {
    const context = await browser.newContext({
      viewport,
      extraHTTPHeaders: { Origin: stack.webUrl },
    });
    const page = await context.newPage();
    page.on('dialog', (d) => void d.accept());
    const apiRequests: string[] = [];
    let recording = false;
    page.on('request', (r) => {
      if (recording && r.url().includes('/api/'))
        apiRequests.push(
          r.method() + ' ' + new URL(r.url()).pathname + ' ' + (r.postData() || '').slice(0, 60),
        );
    });
    await page.goto(stack.webUrl, { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Email').waitFor({ timeout: 90000 });
    await page.getByLabel('Email').fill('owner@example.test');
    await page.getByLabel('Password').fill(randomBytes(18).toString('base64url'));
    await page.getByRole('button', { name: 'Create owner' }).click();
    await page.waitForFunction(
      () => !document.body.innerText.includes('Create owner account'),
      null,
      { timeout: 60000 },
    );
    const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
    await welcome.waitFor({ timeout: 15000 }).then(
      () => welcome.click(),
      () => {},
    );

    // Phase A: polling on (default).
    await openNetwork(page);
    const toggle = page.getByRole('switch');
    report(
      `k3-${label}-default-on`,
      (await toggle.isChecked()) === true,
      `switch checked=${await toggle.isChecked()}`,
    );
    await page.waitForTimeout(16000);
    const rowsOn = await page.getByTestId('network-list').locator('tbody tr').count();
    const heartbeatRow = await page
      .getByTestId('network-list')
      .getByText('team.heartbeat', { exact: true })
      .count();
    await page.screenshot({ path: `artifacts/r19-21/screens/batch25-k3-${label}-on-${tag}.png` });
    report(
      `k3-${label}-on-lists-requests`,
      rowsOn >= 1 && heartbeatRow >= 1,
      `rows=${rowsOn} heartbeatRows=${heartbeatRow}`,
    );

    await closeModals(page);
    await page.getByRole('button', { name: 'Providers', exact: true }).click();
    // The 2 s runner timer lives in the provider manager, so that modal is open for both phases.
    await page.getByRole('button', { name: 'Command providers & accounts' }).click();
    await page
      .getByRole('dialog')
      .waitFor({ timeout: 10000 })
      .catch(() => {});
    await page.waitForTimeout(1000);
    recording = true;
    await page.waitForTimeout(6500);
    const depthOn = apiRequests.filter((x) => x.includes('runner.status')).length;
    recording = false;
    report(
      `k3-${label}-on-timer-sends`,
      depthOn >= 2,
      `runner.status requests in 6.5 s with polling on=${depthOn}`,
    );

    // Phase B: polling off, one idle minute on the Providers page.
    await openNetwork(page);
    await toggle.click();
    report(
      `k3-${label}-off-switch`,
      (await toggle.isChecked()) === false,
      `switch checked=${await toggle.isChecked()}`,
    );
    await page.getByRole('button', { name: 'Providers', exact: true }).click();
    await page.getByRole('button', { name: 'Command providers & accounts' }).click();
    await page
      .getByRole('dialog')
      .waitFor({ timeout: 10000 })
      .catch(() => {});
    await page.waitForTimeout(3000);
    apiRequests.length = 0;
    recording = true;
    await page.waitForTimeout(65000);
    recording = false;
    report(
      `k3-${label}-off-idle-minute-silent`,
      apiRequests.length === 0,
      `/api requests during one idle minute=${apiRequests.length}${apiRequests.length ? ' ' + apiRequests.slice(0, 3).join(' | ') : ''}`,
    );

    await openNetwork(page);
    await page
      .getByTestId('network-empty')
      .waitFor({ timeout: 10000 })
      .catch(() => {});
    const emptyVisible = await page.getByTestId('network-empty').count();
    const rowsOff = await page.getByTestId('network-list').count();
    await page.screenshot({
      path: `artifacts/r19-21/screens/batch25-k3-${label}-off-empty-${tag}.png`,
    });
    report(
      `k3-${label}-off-empty-list`,
      emptyVisible === 1 && rowsOff === 0,
      `emptyNotice=${emptyVisible} list=${rowsOff}`,
    );
    await context.close();
  } finally {
    await stack.stop();
  }
}
await browser.close();
console.log(failures ? `FAIL batch25 K3: ${failures}` : 'PASS batch25 K3');
process.exitCode = failures ? 1 : 0;
