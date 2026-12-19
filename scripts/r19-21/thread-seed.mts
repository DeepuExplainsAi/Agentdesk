// Seeded-thread path for on-screen checks. A fresh owner gets one agent, one thread, one user
// message and one assistant reply from the built-in offline demo provider, then the thread is open
// on screen. Every later on-screen check in batch 24e opens its thread through this module, so no
// check depends on the Providers page the owner lands on.
import { randomBytes, randomUUID } from 'node:crypto';
import type { Browser, BrowserContext, Page } from 'playwright-core';
import { startStack, commandCaller } from './harness.mts';

export type Seeded = {
  context: BrowserContext;
  page: Page;
  stop: () => Promise<void>;
  agentId: string;
  threadId: string;
  /** Data directory of this stack; a probe may open agentdesk.db in it to seed rows. */
  dataDir: string;
};

/** Starts a stack, makes an owner at the given viewport, and seeds one agent, thread and reply. */
export async function openSeededThread(
  browser: Browser,
  viewport: { width: number; height: number },
  opts: { userText?: string; replyWait?: number; conversation?: 'thread' | 'main' } = {},
): Promise<Seeded> {
  const stack = await startStack();
  try {
    const context = await browser.newContext({
      viewport,
      extraHTTPHeaders: { Origin: stack.webUrl },
    });
    const page = await context.newPage();
    page.on('dialog', (d) => void d.accept());
    await page.goto(stack.webUrl, { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Email').waitFor({ timeout: 90000 });
    await page.getByLabel('Email').fill('owner@example.test');
    await page.getByLabel('Password').fill(randomBytes(18).toString('base64url'));
    await page.getByRole('button', { name: 'Create owner' }).click();
    await page.waitForFunction(() => !document.body.innerText.includes('Create owner account'), null, {
      timeout: 60000,
    });
    const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
    await welcome.waitFor({ timeout: 15000 }).then(
      () => welcome.click(),
      () => {},
    );

    const call = commandCaller(page);
    const agent = await call('agent.create', { name: 'Lead' });
    const agentId = agent.body?.id as string;
    if (!agentId) throw new Error('agent.create returned no id: ' + JSON.stringify(agent).slice(0, 200));
    const thread = await call('thread.create', { agentId, name: 'Seeded thread' });
    const threadId = thread.body?.id as string;
    if (!threadId) throw new Error('thread.create returned no id: ' + JSON.stringify(thread).slice(0, 200));
    const text = opts.userText ?? 'Hello. Summarise what you can do here, in two sentences.';
    const sent = await call('message.send', {
      agentId,
      conversationId: opts.conversation === 'main' ? agentId : threadId,
      clientMessageId: randomUUID(),
      text,
    });
    if (sent.status >= 400) throw new Error('message.send failed: ' + JSON.stringify(sent).slice(0, 200));

    // The demo reply arrives through the app's own event stream; wait for it on the page.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page
      .getByRole('button', { name: new RegExp('^Lead\\b') })
      .first()
      .click()
      .catch(() => {});
    await page.waitForTimeout(opts.replyWait ?? 4000);
    // The message was sent into the seeded thread, so open that thread's tab.
    await page
      .getByRole('button', { name: opts.conversation === 'main' ? 'Main chat' : 'Seeded thread' })
      .first()
      .click()
      .catch(() => {});
    await page.waitForTimeout(800);
    return {
      context,
      page,
      agentId,
      threadId,
      dataDir: stack.dataDir,
      stop: async () => {
        await context.close().catch(() => {});
        await stack.stop();
      },
    };
  } catch (error) {
    await stack.stop();
    throw error;
  }
}

