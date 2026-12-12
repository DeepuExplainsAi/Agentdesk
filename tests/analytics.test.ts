import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Analytics } from '../server/analytics';

let dir: string, store: Store;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-analytics-'));
  store = new Store(dir);
});
afterEach(() => {
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('nothing is stored or sent before the owner opts in', () => {
  const sent: unknown[] = [];
  const analytics = new Analytics(store, (payload) => sent.push(payload));
  analytics.turnSucceeded('account-ada');
  analytics.turnSucceeded('account-ben');
  expect(store.all('analyticsAccounts')).toHaveLength(0);
  expect(sent).toHaveLength(0);
  expect(analytics.productNumber()).toBe(0);
  expect(store.get('analytics', 'install')).toBeUndefined();
});

it('after opt-in, one anonymous install id is created and the product number counts each account once', () => {
  const sent: any[] = [];
  const analytics = new Analytics(store, (payload) => sent.push(payload));
  analytics.setOptIn(true);
  const id = analytics.installId();
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  expect(analytics.installId()).toBe(id);
  analytics.turnSucceeded('account-ada');
  analytics.turnSucceeded('account-ada');
  analytics.turnSucceeded('account-ben');
  expect(analytics.productNumber()).toBe(2);
});

it('the payload carries only the install id, the event name and the day; no account, text or path', () => {
  const sent: any[] = [];
  const analytics = new Analytics(store, (payload) => sent.push(payload));
  analytics.setOptIn(true);
  analytics.turnSucceeded('account-ada');
  expect(sent).toHaveLength(1);
  expect(Object.keys(sent[0]).sort()).toEqual(['day', 'event', 'installId']);
  expect(JSON.stringify(sent[0])).not.toContain('account-ada');
  expect(sent[0].event).toBe('turn.success');
});

it('opting out stops new records and sending; the stored install id is kept', () => {
  const sent: any[] = [];
  const analytics = new Analytics(store, (payload) => sent.push(payload));
  analytics.setOptIn(true);
  const id = analytics.installId();
  analytics.setOptIn(false);
  analytics.turnSucceeded('account-cy');
  expect(sent).toHaveLength(0);
  expect(analytics.installId()).toBe(id);
});

it('a completed assistant reply counts as a successful turn only after opt-in', async () => {
  const { Core } = await import('../server/core');
  const core = new Core(store);
  const reply = (id: string) =>
    core.message({
      id,
      agentId: 'agent-x',
      conversationId: 'conversation-x',
      role: 'assistant',
      text: 'done',
      status: 'complete',
      createdAt: Date.now(),
      pinned: false,
    } as any);
  reply('before-optin');
  expect(core.analytics.productNumber()).toBe(0);
  core.analytics.setOptIn(true);
  reply('after-optin');
  expect(core.analytics.productNumber()).toBe(1);
});
