import { test, expect } from '@playwright/test';
import { inventory } from '../../scripts/click-audit';

test('all-control inventory includes native disclosures and only their currently visible children', async ({
  page,
}) => {
  await page.setContent(`<details><summary>Column options</summary>
    <label><input type="checkbox" checked>Notes column</label></details>
    <button disabled title="No local fixture service">Unavailable action</button>`);
  const closed = await inventory(page);
  expect(closed.find((control) => control.name === 'Column options')).toMatchObject({
    action: 'click',
    disabled: false,
  });
  expect(closed.some((control) => control.name === 'Notes column')).toBe(false);
  expect(closed.find((control) => control.name === 'Unavailable action')).toMatchObject({
    disabled: true,
    reason: 'No local fixture service',
  });
  await page.locator('summary').click();
  const open = await inventory(page);
  expect(open.find((control) => control.name === 'Notes column')).toMatchObject({
    action: 'click',
    role: 'checkbox',
    disabled: false,
  });
  await page.getByRole('checkbox', { name: 'Notes column' }).uncheck();
  await expect(page.getByRole('checkbox', { name: 'Notes column' })).not.toBeChecked();
});

test('layout detector measures native summary click targets too', async ({ page }) => {
  const { auditPage } = await import('../../scripts/audit/geometry');
  await page.setContent(
    '<details><summary style="width:10px;height:10px">Tiny disclosure</summary></details>',
  );
  expect((await auditPage(page)).findings).toContainEqual(
    expect.objectContaining({ kind: 'small-target', target: 'Tiny disclosure' }),
  );
});

test('chat navigation waits for delayed rows without collapsing a visible desktop sidebar', async ({
  page,
}) => {
  const { chat } = await import('../../scripts/audit/catalog');
  await page.setContent(`<div class="conversation">Conversation shell</div>
    <aside class="sidebar" style="width:200px;height:200px"></aside>
    <button aria-label="Toggle sidebar" onclick="document.body.dataset.toggles='1'">Toggle</button>`);
  await page.evaluate(() => {
    document.body.dataset.toggles = '0';
    setTimeout(() => {
      const row = document.createElement('button');
      row.className = 'agent-hit';
      row.textContent = 'Delayed agent';
      row.onclick = () => {
        document.body.dataset.selected = 'yes';
      };
      document.querySelector('aside.sidebar')!.append(row);
    }, 150);
  });
  await chat({ page, base: '', state: {}, api: async () => ({}) });
  await expect(page.locator('body')).toHaveAttribute('data-toggles', '0');
  await expect(page.locator('body')).toHaveAttribute('data-selected', 'yes');
});

test('compact sidebar search explicitly expands and focuses the real chat search control', async ({
  browser,
}) => {
  const { auditServer } = await import('../../scripts/audit/server');
  const { fixtures, chat } = await import('../../scripts/audit/catalog');
  const { mkdirSync } = await import('node:fs');
  const host = await auditServer('compact-search-ui');
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: { Origin: host.base },
  });
  try {
    const data = await fixtures(context.request, host.base, true);
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.locator('.page-rail').waitFor();
    await chat({ page, base: host.base, ...data });
    await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
    await expect(page.locator('aside.sidebar')).toHaveClass(/compact-sidebar/);
    await page.getByRole('button', { name: 'Expand sidebar search', exact: true }).click();
    await expect(page.locator('aside.sidebar')).not.toHaveClass(/compact-sidebar/);
    await expect(page.getByRole('textbox', { name: 'Search chats', exact: true })).toBeFocused();
    await page.getByRole('textbox', { name: 'Search chats', exact: true }).fill('Atlas');
    await expect(page.locator('.agent-hit')).toHaveCount(1);
    await expect(page.locator('.agent-hit')).toContainText('Atlas');
    mkdirSync('artifacts/user-walkthrough/journeys', { recursive: true });
    await page.screenshot({
      path: 'artifacts/user-walkthrough/journeys/compact-sidebar-search.png',
    });
  } finally {
    await context.close();
    host.close();
  }
});

test('radio inventory distinguishes checked no-op from enabled alternatives without exempting checkboxes', async ({
  page,
}) => {
  await page.setContent(
    '<form><label><input type="radio" name="choice" checked>First</label><label><input type="radio" name="choice">Second</label><label><input type="checkbox" checked>Toggle</label></form>',
  );
  const rows = await inventory(page);
  expect(rows.find((row) => row.name === 'First')).toMatchObject({ role: 'radio', selected: true });
  expect(rows.find((row) => row.name === 'Second')).toMatchObject({
    role: 'radio',
    selected: false,
  });
  expect(rows.find((row) => row.name === 'Toggle')).toMatchObject({
    role: 'checkbox',
    selected: false,
  });
  await page.getByLabel('Second', { exact: true }).check();
  const changed = await inventory(page);
  expect(changed.find((row) => row.name === 'Second')?.selected).toBe(true);
  expect(changed.find((row) => row.name === 'First')?.selected).toBe(false);
});

test('inventory keeps block-separated native radio labels addressable after snapshot node replacement', async ({
  page,
}) => {
  const markup =
    '<label><input type="radio" name="choice"><span><strong>C. Review</strong><small style="display:block">Bring a draft.</small></span></label>';
  await page.setContent(markup);
  const rows = await inventory(page);
  const radio = rows.find((row) => row.role === 'radio')!;
  expect(radio.name).toBe('C. Review Bring a draft.');
  await page.setContent(markup);
  await page.getByRole('radio', { name: radio.name, exact: true }).check();
  await expect(page.getByRole('radio', { name: radio.name, exact: true })).toBeChecked();
});

test('SVG connectors remain inventoried and actionable despite animated className objects', async ({
  page,
}) => {
  await page.setContent(
    '<svg width="300" height="120"><path role="button" tabindex="0" aria-label="Remove connection" class="workflow-edge active" d="M20 20 L200 60" stroke="black" stroke-width="12" onclick="this.remove()" /></svg>',
  );
  const rows = await inventory(page);
  expect(rows.find((row) => row.name === 'Remove connection')).toMatchObject({
    role: 'button',
    disabled: false,
    action: 'click',
  });
  await page.getByRole('button', { name: 'Remove connection', exact: true }).click();
  expect((await inventory(page)).some((row) => row.name === 'Remove connection')).toBe(false);
});
