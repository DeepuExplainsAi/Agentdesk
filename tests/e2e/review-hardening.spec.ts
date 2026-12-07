import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, chat, nav } from '../../scripts/audit/catalog';
import { Core } from '../../server/core';
import { Store } from '../../server/db';

test('quiet-only history, quiet search and status polling recover visibly across reload', async ({
  browser,
}) => {
  const host = await auditServer('review-recovery');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, false);
    const agent = await data.api('agent.create', { name: 'Quiet-only fixture' });
    const provider = await data.api('runner.save', {
      name: 'Status fixture',
      command: process.execPath,
      args: [resolve('tests/fixtures/command-agent.mjs')],
      models: ['fixture-model'],
    });
    const core = new Core(new Store(host.dir));
    try {
      core.delivery({
        id: 'quiet-only',
        clientMessageId: 'quiet-only',
        agentId: agent.id,
        conversationId: agent.id,
        text: 'Quiet prompt',
        status: 'complete',
        lane: 'main',
        createdAt: Date.now(),
        queueOrder: 0,
        quiet: true,
      });
      core.message({
        id: 'quiet-only-answer',
        deliveryId: 'quiet-only',
        agentId: agent.id,
        conversationId: agent.id,
        role: 'assistant',
        text: 'Quiet-only searchable answer',
        status: 'complete',
        createdAt: Date.now(),
        pinned: false,
      });
    } finally {
      core.store.close();
    }
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.locator('.page-rail').waitFor();
    await chat({ page, base: host.base, ...data });
    await page.getByRole('button', { name: 'Open Quiet-only fixture', exact: true }).click();
    const quiet = page.locator('details.quiet-run');
    await expect(quiet).toBeVisible();
    await expect(quiet.locator('p')).toBeHidden();
    await quiet.locator('summary').click();
    await expect(quiet.locator('p')).toBeVisible();
    await expect(quiet.locator('p')).toHaveText('Quiet-only searchable answer');
    mkdirSync('artifacts/review-hardening/screenshots', { recursive: true });
    await page.screenshot({
      path: 'artifacts/review-hardening/screenshots/quiet-only-expanded.png',
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Search messages', exact: true }).click();
    await page.locator('.message-search input').fill('searchable');
    await expect(page.locator('.message.assistant')).toContainText('Quiet-only searchable answer');
    await expect(page.locator('details.quiet-run')).toHaveCount(0);
    await expect(page.getByText('Quiet-only searchable answer', { exact: true })).toHaveCount(1);
    await page.reload();
    await page.locator('.page-rail').waitFor();
    await page.getByRole('button', { name: 'Open Quiet-only fixture', exact: true }).click();
    await expect(page.locator('details.quiet-run')).toBeVisible();
    await nav(page, 'Providers');
    await page.getByRole('button', { name: 'Command providers & accounts', exact: true }).click();
    const modal = page.getByRole('dialog');
    await expect(modal).toContainText('Status fixture');
    let fail = true;
    await page.route('**/api/command', async (route) => {
      const body = route.request().postDataJSON();
      if (body?.command !== 'runner.status') return route.continue();
      if (fail) {
        fail = false;
        return route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Fixture poll failure' }),
        });
      }
      // Render the available branch using a local response fixture only; no installer is invoked.
      const response = await route.fetch();
      const value = await response.json();
      value.result.capabilities.pinnedRunners = [provider.id];
      await route.fulfill({ response, json: value });
    });
    await expect(modal.getByRole('alert')).toContainText('Status could not be refreshed', {
      timeout: 10000,
    });
    await expect(modal).toContainText('Status fixture');
    await expect(modal.getByRole('alert')).toHaveCount(0, { timeout: 10000 });
    await expect(
      modal.getByRole('button', { name: 'Install / update', exact: true }),
    ).toBeEnabled();
    await expect(
      modal.getByRole('button', { name: 'Install / update', exact: true }),
    ).toHaveAttribute('title', 'Install / update');
    mkdirSync('artifacts/review-hardening/screenshots', { recursive: true });
    await modal
      .getByRole('button', { name: 'Install / update', exact: true })
      .scrollIntoViewIfNeeded();
    await expect(
      modal.getByRole('button', { name: 'Install / update', exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: 'artifacts/review-hardening/screenshots/runner-poll-recovery.png',
      fullPage: true,
    });
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    host.close();
  }
});

test('workspace tools retain policies and review records across close and reload', async ({
  browser,
}) => {
  const host = await auditServer('review-agent-depth');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, false);
    const agent = await data.api('agent.create', { name: 'Policy source fixture' });
    const peer = await data.api('agent.create', { name: 'Permitted peer fixture' });
    await data.api('agent.policy', { agentId: agent.id, allowed: [peer.id] });
    const core = new Core(new Store(host.dir));
    try {
      core.store.put('reviews', {
        id: 'review-fixture',
        agentId: agent.id,
        text: 'Persisted review fixture',
        status: 'pending',
      });
    } finally {
      core.store.close();
    }
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.locator('.page-rail').waitFor();
    await chat({ page, base: host.base, ...data });
    await page.getByRole('button', { name: 'Open Policy source fixture', exact: true }).click();
    for (let visit = 0; visit < 2; visit++) {
      await page.getByRole('button', { name: 'Workspace tools', exact: true }).click();
      const modal = page.getByRole('dialog');
      await modal.getByRole('button', { name: 'Policies & tasks', exact: true }).click();
      const checkbox = modal
        .getByText('Permitted peer fixture', { exact: true })
        .locator('..')
        .getByRole('checkbox');
      if (visit === 0) {
        await expect(checkbox).toBeChecked();
        await checkbox.uncheck();
        await modal.getByRole('button', { name: 'Save communication policy', exact: true }).click();
      }
      if (visit === 1) await expect(checkbox).not.toBeChecked();
      await modal.getByRole('button', { name: 'Memory review', exact: true }).click();
      await expect(modal).toContainText('Persisted review fixture');
      await expect(modal.getByRole('alert')).toHaveCount(0);
      if (visit === 1) {
        mkdirSync('artifacts/ci-audit/final-browser', { recursive: true });
        await page.screenshot({
          path: 'artifacts/ci-audit/final-browser/persisted-workspace-tools.png',
          fullPage: true,
        });
      }
      await modal.getByRole('button', { name: 'Close dialog', exact: true }).click();
      await page.reload();
      await page.locator('.page-rail').waitFor();
      await page.getByRole('button', { name: 'Open Policy source fixture', exact: true }).click();
    }
    expect(
      (await data.api('depth.list')).communicationPolicies.find((r: any) => r.id === agent.id)
        .allowed,
    ).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    host.close();
  }
});
