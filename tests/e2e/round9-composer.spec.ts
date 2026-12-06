import { test, expect } from '@playwright/test';
import { auditServer } from '../../scripts/audit/server';
import { fixtures } from '../../scripts/audit/catalog';

test('send acknowledgement preserves newer composer edits, including retyped identical text, and persists each submission once', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const host = await auditServer('composer-revisions');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  let release: (() => void) | undefined;
  try {
    const { api } = await fixtures(context.request, host.base, false);
    const agent = await api('agent.create', { name: 'Composer revision fixture' });
    await context.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    const page = await context.newPage();
    await page.goto(host.base);
    await page.locator('.agent-hit').first().click();
    const input = page.getByRole('textbox', {
      name: 'Message Composer revision fixture',
      exact: true,
    });
    const send = page.getByRole('button', { name: /^(Send|Queue) message$/ });
    let hold: { gate: Promise<void>; observed: () => void } | undefined;
    await page.route('**/api/command', async (route) => {
      if (route.request().postDataJSON()?.command !== 'message.send' || !hold)
        return route.continue();
      const current = hold;
      const response = await route.fetch();
      current.observed();
      await current.gate;
      await route.fulfill({ response });
    });
    const first = 'First pending submission';
    const next = 'Fresh queued composer text';
    await input.fill(first);
    for (const expected of [next, next]) {
      let observed!: () => void;
      const received = new Promise<void>((resolve) => {
        observed = resolve;
      });
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      hold = { gate, observed };
      await send.click();
      await received;
      await expect(send).toBeDisabled();
      // Deliberately edit even on the identical-text pass; equality alone is insufficient.
      await input.fill('Temporary newer edit');
      await input.fill(expected);
      await expect(input).toHaveValue(expected);
      release!();
      await expect(send).toBeEnabled();
      await expect(input).toHaveValue(expected);
      hold = undefined;
    }
    await send.click();
    await expect(input).toHaveValue('');
    const snapshot = await api('workspace.snapshot');
    const deliveries = snapshot.deliveries.filter((d: any) => d.agentId === agent.id);
    expect(deliveries.map((d: any) => d.text).sort()).toEqual([first, next, next].sort());
    expect(new Set(deliveries.map((d: any) => d.clientMessageId)).size).toBe(3);
    await page.reload();
    const persisted = await api('workspace.snapshot');
    expect(persisted.deliveries.filter((d: any) => d.agentId === agent.id)).toHaveLength(3);
  } finally {
    release?.();
    await context.close();
    host.close();
  }
});
