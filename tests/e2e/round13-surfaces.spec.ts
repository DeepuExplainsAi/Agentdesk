import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, states, nav } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';
import { mailFixture } from '../fixtures/mail-server';
const sizes = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];

test('four reviewed surfaces at three widths', async ({ browser }) => {
  test.setTimeout(240000);
  const stage = process.env.ROUND13_CAPTURE === 'before' ? 'before' : 'after';
  const host = await auditServer('round13-' + stage, { AGENTDESK_ALLOW_LOCAL_MAIL: '1' });
  const mail = await mailFixture();
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  const findings: unknown[] = [];
  const errors: string[] = [];
  mkdirSync('artifacts/round13/' + stage, { recursive: true });
  try {
    const data = await fixtures(context.request, host.base, true);
    await data.api('customer.save', {
      name: 'Zinnia Studio',
      email: 'studio@example.test',
      notes: 'Local fixture',
      tags: ['Review'],
    });
    await data.api('customer.save', {
      name: 'Acorn Works',
      email: 'acorn@example.test',
      notes: 'Planning fixture',
      tags: ['Active'],
    });
    await data.api('mail.configure', {
      host: '127.0.0.1',
      imapPort: mail.imapPort,
      smtpPort: mail.smtpPort,
      user: 'fixture',
      password: 'fixture-only',
      tls: false,
    });
    await data.api('mail.sync');
    const message = (await data.api('depth.list')).mailMessages[0];
    await data.api('mail.tags', { id: message.id, tags: ['Review', 'Keep'] });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    for (const size of sizes) {
      await page.setViewportSize(size);
      for (const surface of ['marketplace', 'crm', 'email', 'general']) {
        await page.goto(host.base);
        await page.locator('.page-rail').waitFor();
        if (surface === 'general') {
          await states
            .find((s) => s.id === 'settings-general')!
            .open({ page, base: host.base, ...data });
          await page
            .locator('.settings-content input[type="checkbox"]')
            .first()
            .scrollIntoViewIfNeeded();
        } else {
          await nav(
            page,
            surface === 'marketplace' ? 'Marketplace' : surface === 'crm' ? 'CRM' : 'Email',
          );
          if (surface === 'email')
            await page
              .getByRole('button', { name: /^Fixture message/ })
              .first()
              .click();
        }
        if (stage === 'after') {
          const layout = await auditPage(page);
          const axe = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
            .analyze();
          findings.push({
            surface,
            ...size,
            findings: layout.findings,
            accessibilityViolations: axe.violations,
          });
          expect(layout.findings).toEqual([]);
          expect(axe.violations).toEqual([]);
        }
        await page.screenshot({ path: `artifacts/round13/${stage}/${surface}-${size.width}.png` });
        if (stage === 'after' && surface === 'marketplace') {
          await expect(page.locator('.connector-card')).toHaveCount(14);
          await expect(
            page.getByRole('region', { name: 'Messaging', exact: true }).locator('.connector-card'),
          ).toHaveCount(4);
          await expect(
            page
              .getByRole('region', { name: 'Password managers', exact: true })
              .locator('.connector-card'),
          ).toHaveCount(3);
          await expect(page.locator('.connector-card button:disabled')).toHaveCount(12);
          await page
            .getByRole('button', { name: 'Configure Custom HTTP connection', exact: true })
            .click();
          await expect(page.getByLabel('Connection name', { exact: true })).toHaveValue(
            'Custom HTTP connection',
          );
          await page
            .getByRole('button', { name: 'Configure Custom command connection', exact: true })
            .click();
          await expect(page.getByLabel('Connection name', { exact: true })).toHaveValue(
            'Custom command connection',
          );
        }
        if (stage === 'after' && surface === 'crm') {
          await expect(page.locator('.crm-table')).toBeVisible();
          await page.getByRole('button', { name: 'Sort by Name', exact: true }).click();
          await expect(page.locator('.crm-table th').first()).toHaveAttribute(
            'aria-sort',
            'descending',
          );
          await page.getByRole('button', { name: 'Add filter', exact: true }).click();
          await page.getByLabel('Filter column', { exact: true }).selectOption('tags');
          await page.getByLabel('Contains value', { exact: true }).fill('Active');
          await expect(page.locator('.crm-table tbody tr')).toHaveCount(1);
          await expect(page.locator('.crm-table tbody')).toContainText('Acorn Works');
          await page.getByText('Columns', { exact: true }).click();
          await page
            .locator('.crm-columns')
            .getByRole('checkbox', { name: 'Notes', exact: true })
            .uncheck();
          await expect(
            page.getByRole('button', { name: 'Sort by Notes', exact: true }),
          ).toHaveCount(0);
          await page.getByText('Columns', { exact: true }).click();
          const download = page.waitForEvent('download', { timeout: 15000 });
          await page.getByRole('button', { name: 'Export customers CSV', exact: true }).click();
          const csv = readFileSync((await (await download).path())!, 'utf8');
          expect(csv).toContain('Acorn Works');
          expect(csv).not.toContain('Zinnia Studio');
          expect(csv.split('\r\n')[0]).not.toContain('notes');
          await page.getByRole('button', { name: 'Payments', exact: true }).click();
          await expect(
            page.getByRole('button', { name: 'Connect payments', exact: true }),
          ).toBeDisabled();
          await expect(page.locator('.crm-table')).toHaveCount(0);
        }
        if (stage === 'after' && surface === 'email') {
          expect(
            await page
              .locator('.mail-workspace')
              .evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length),
          ).toBe(size.width > 760 ? 3 : 1);
          await expect(page.locator('.mail-message-list .mail-tag')).toHaveCount(2);
          await page.getByRole('button', { name: 'Mark unread locally', exact: true }).click();
          await expect(
            page
              .locator('.mail-folders button')
              .filter({ hasText: 'INBOX' })
              .locator('.mail-unread-count'),
          ).toHaveText('1');
          await page.getByRole('button', { name: 'Mark read locally', exact: true }).click();
          await expect(
            page
              .locator('.mail-folders button')
              .filter({ hasText: 'INBOX' })
              .locator('.mail-unread-count'),
          ).toHaveText('0');
          expect(
            (await data.api('depth.list')).mailMessages.find((m: any) => m.id === message.id)
              .unread,
          ).toBe(false);
        }
        if (stage === 'after' && surface === 'general') {
          const overlap = await page.locator('.general-settings label').evaluateAll((labels) =>
            labels.some((label) => {
              const input = label.querySelector<HTMLInputElement>('input[type="checkbox"]');
              if (!input) return false;
              const box = input.getBoundingClientRect();
              return [...label.childNodes]
                .filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())
                .some((node) => {
                  const range = document.createRange();
                  range.selectNodeContents(node);
                  const text = range.getBoundingClientRect();
                  return (
                    text.left < box.right &&
                    text.right > box.left &&
                    text.top < box.bottom &&
                    text.bottom > box.top
                  );
                });
            }),
          );
          expect(overlap).toBe(false);
          const checkbox = page.locator('.general-settings input[type="checkbox"]').first();
          await checkbox.check();
          await expect(checkbox).toBeChecked();
          await checkbox.uncheck();
        }
      }
    }
    expect(errors).toEqual([]);
    writeFileSync(
      `artifacts/round13/${stage}/results.json`,
      JSON.stringify({ stage, captures: 12, findings, errors }, null, 2) + '\n',
    );
  } finally {
    try {
      await context.close();
    } finally {
      host.close();
      mail.close();
    }
  }
});
