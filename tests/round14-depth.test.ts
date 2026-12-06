import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { BrowserService } from '../server/browser';
import { actors } from '../server/request-context';
import { RoutineDepth } from '../server/routine-depth';

it('persists one root and visible lead assignment per selected member, serializes replay, and consumes follow-up replies by cursor', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'depth-channel-'));
  const core = new Core(new Store(dir));
  try {
    const lead = await core.execute('agent.create', { name: 'Robin' });
    const peer = await core.execute('agent.create', { name: 'Nora' });
    const channel = await core.execute('channel.save', {
      name: 'Review',
      agentIds: [lead.id, peer.id],
      leadId: lead.id,
    });
    let routingCalls = 0;
    core.routeChannel = async () => {
      routingCalls++;
      return [lead.id];
    };
    const input = {
      agentId: lead.id,
      conversationId: channel.id,
      clientMessageId: 'fanout-fixture',
      text: '@everyone inspect',
    };
    const [first, replay] = await Promise.all([
      core.execute('message.send', input),
      core.execute('message.send', input),
    ]);
    expect(first.fanout).toEqual(replay.fanout);
    expect(core.store.all('channelRoots')).toHaveLength(2);
    expect(core.snapshot().messages.filter((m) => m.id.startsWith('assignment-'))).toHaveLength(2);
    expect(routingCalls).toBe(0);
    const leadTurn = core.prepareChannelPacket(core.getDelivery(first.fanout[0]));
    expect(leadTurn.packet).toContain('Nora');
    core.message({
      id: 'fixture-reply',
      deliveryId: first.fanout[1],
      conversationId: channel.id,
      agentId: peer.id,
      role: 'assistant',
      text: 'First request reply',
      status: 'complete',
      pinned: false,
      createdAt: Date.now(),
    });
    core.delivery({ ...core.getDelivery(first.fanout[1]), status: 'complete' });
    expect(core.prepareChannelPacket(core.getDelivery(first.fanout[0])).packet).not.toContain(
      'First request reply',
    );
    const followup = await core.execute('message.send', {
      ...input,
      clientMessageId: 'followup-fixture',
      text: '@Robin summarize prior work',
    });
    expect(core.prepareChannelPacket(followup).packet).toContain('First request reply');
    core.delivery({ ...core.getDelivery(followup.id), status: 'stopped' });
    const resumed = await core.execute('message.send', {
      ...input,
      clientMessageId: 'resume-fixture',
      text: 'continue',
    });
    expect(resumed.rootTaskId).toBe(followup.rootTaskId);
    expect(core.store.all('channelRoots')).toHaveLength(3);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('quiet completion finalizes suppression before downstream notifications without changing unread state', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'depth-quiet-'));
  const core = new Core(new Store(dir));
  try {
    const agent = await core.execute('agent.create', { name: 'Quiet fixture' });
    const routines = new RoutineDepth(core);
    core.store.put('routineOptions', { id: 'routine-fixture', quiet: true });
    const first = core.enqueue({
      agentId: agent.id,
      routineId: 'routine-fixture',
      text: 'local fixture',
      clientMessageId: 'first',
    });
    routines.complete({ ...first, status: 'complete' }, 'unchanged');
    const second = core.enqueue({
      agentId: agent.id,
      routineId: 'routine-fixture',
      text: 'local fixture',
      clientMessageId: 'second',
    });
    expect(second.quietPending).toBe(true);
    routines.complete({ ...second, status: 'complete' }, 'unchanged');
    expect(core.getDelivery(second.id)).toMatchObject({
      quiet: true,
      quietPending: false,
      suppressNotification: true,
    });
    expect(core.require<any>('agents', agent.id).unread).toBe(false);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('fixture page rejects visible consent only outside human use, reports challenges, and adopts private popups', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'depth-browser-'));
  const core = new Core(new Store(dir));
  const browser = new BrowserService(core);
  try {
    const agent = await core.execute('agent.create', { name: 'Browser fixture' });
    const tab = await core.execute('browser.open', { agentId: agent.id });
    const page = await browser.page(tab.id);
    const consent =
      '<section role="dialog" aria-label="Cookie consent"><h2>Cookie preferences</h2><button onclick="document.body.dataset.accepted=\'yes\'">Accept all</button><button hidden onclick="document.body.dataset.hidden=\'yes\'">Reject all</button><button onclick="document.body.dataset.rejected=\'yes\'">Reject all</button></section>';
    await page.setContent(consent);
    await actors.run({ role: 'read-only', agentIds: [agent.id], agentAccess: {} } as any, () =>
      core.execute('browser.snapshot', { id: tab.id }),
    );
    expect(await page.locator('body').getAttribute('data-rejected')).toBeNull();
    await core.execute('browser.snapshot', { id: tab.id });
    expect(await page.locator('body').getAttribute('data-rejected')).toBe('yes');
    expect(await page.locator('body').getAttribute('data-accepted')).toBeNull();
    expect(await page.locator('body').getAttribute('data-hidden')).toBeNull();
    await page.setContent(consent);
    await core.execute('browser.focus', { id: tab.id });
    await core.execute('browser.snapshot', { id: tab.id });
    expect(await page.locator('body').getAttribute('data-rejected')).toBeNull();
    await core.execute('browser.takeover', { id: tab.id, takeover: false });
    await page.setContent('<h1>Checking your browser</h1>');
    expect((await core.execute('browser.snapshot', { id: tab.id })).at(-1).challenge.status).toBe(
      'checking',
    );
    await page.setContent('<h1>Verify you are human</h1>');
    expect((await core.execute('browser.snapshot', { id: tab.id })).at(-1).challenge).toMatchObject(
      { status: 'needs-user', takeoverSuggested: true, autoSolved: false },
    );
    const popup = page.waitForEvent('popup');
    await page.evaluate(() => {
      window.open('about:blank#access_token=fixture-only');
    });
    await popup;
    await expect
      .poll(() => core.snapshot().browserTabs.filter((t) => t.openerId === tab.id).length)
      .toBe(1);
    const adopted = core.snapshot().browserTabs.find((t) => t.openerId === tab.id)!;
    expect(adopted.ephemeral).toBe(true);
    expect(adopted.url).not.toContain('fixture-only');
    await expect(
      core.execute('browser.profile', { agentId: agent.id, action: 'save' }),
    ).rejects.toThrow('private popup');
    await core.execute('browser.profile', { agentId: agent.id, action: 'restore' });
    expect(browser.privateContexts.has(agent.id)).toBe(false);
    const fresh = await browser.page(tab.id);
    for (let i = 0; i < 9; i++) await core.execute('browser.open', { agentId: agent.id });
    const extraPopup = fresh.waitForEvent('popup');
    await fresh.evaluate(() => {
      window.open('about:blank');
    });
    const excess = await extraPopup;
    await expect.poll(() => excess.isClosed()).toBe(true);
    expect(core.snapshot().browserTabs.filter((t) => t.agentId === agent.id)).toHaveLength(10);
  } finally {
    await browser.close();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);
