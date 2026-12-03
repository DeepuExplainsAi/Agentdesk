import type { Browser, Page, BrowserContext } from 'playwright-core';
import type { Core } from './core';
import { uid } from './core';
import type { BrowserTab } from '../shared/types';
export function validateBrowserUrl(value: string) {
  if (value === 'agentdesk://welcome') return value;
  let url: URL;
  try {
    url = new URL(value.includes('://') ? value : 'https://' + value);
  } catch {
    throw new Error('Enter a valid web address');
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    throw new Error('Only HTTP(S) pages without embedded credentials are allowed');
  return url.toString();
}
export class BrowserService {
  cleanup: () => void;
  browser?: Browser;
  launching?: Promise<Browser>;
  pages = new Map<string, Page>();
  contexts = new Map<string, BrowserContext>();
  pending = new Map<string, Promise<Page>>();
  pendingContexts = new Map<string, Promise<BrowserContext>>();
  closed = false;
  constructor(readonly core: Core) {
    this.cleanup = () => {
      for (const [id, page] of this.pages)
        if (!core.store.get('browserTabs', id)) {
          void page.close().catch(() => {});
          this.pages.delete(id);
        }
      for (const [id, context] of this.contexts)
        if (!core.store.get('agents', id)) {
          void context.close().catch(() => {});
          this.contexts.delete(id);
        }
    };
    core.events.on('change', this.cleanup);
    core.handlers.set('browser.open', async ({ agentId, url }) => {
      core.require('agents', agentId);
      if (
        core.store.all<BrowserTab>('browserTabs').filter((t) => t.agentId === agentId).length >= 10
      )
        throw new Error('Up to 10 browser tabs per agent');
      const tab = {
        id: uid('tab'),
        agentId,
        url: validateBrowserUrl(url),
        title: 'New page',
        takeover: false,
      };
      core.store.put('browserTabs', tab);
      try {
        await this.page(tab.id);
        return core.require('browserTabs', tab.id);
      } catch (e) {
        core.store.remove('browserTabs', tab.id);
        throw e;
      }
    });
    core.handlers.set('browser.close', async ({ id }) => {
      core.require('browserTabs', id);
      await this.pages.get(id)?.close();
      this.pages.delete(id);
      core.store.remove('browserTabs', id);
      return { ok: true };
    });
    core.handlers.set('browser.navigate', async ({ id, url }) => {
      const tab = core.require<BrowserTab>('browserTabs', id);
      const target = validateBrowserUrl(url);
      const page = await this.page(id);
      await this.goto(page, target);
      const title = await page.title();
      return core.store.put('browserTabs', {
        ...core.require<BrowserTab>('browserTabs', id),
        url: target,
        title,
      });
    });
    core.handlers.set('browser.takeover', ({ id, takeover }) => {
      const tab = core.require<BrowserTab>('browserTabs', id);
      return core.store.put('browserTabs', { ...tab, takeover });
    });
    core.handlers.set('browser.view', async ({ id }) => {
      const page = await this.page(id);
      return {
        image: (await page.screenshot({ type: 'jpeg', quality: 70, timeout: 10000 })).toString(
          'base64',
        ),
        width: 1200,
        height: 800,
        title: await page.title(),
        url: core.require<BrowserTab>('browserTabs', id).url,
      };
    });
    core.handlers.set('browser.snapshot', async ({ id }) => {
      const tab = core.require<BrowserTab>('browserTabs', id);
      if (tab.takeover) throw new Error('You control this page. Agent inspection is paused.');
      const page = await this.page(id);
      if (core.require<BrowserTab>('browserTabs', id).takeover)
        throw new Error('You control this page. Agent inspection is paused.');
      return this.refs(page);
    });
    for (const command of ['browser.action', 'browser.agentAction'])
      core.handlers.set(command, async (input) => {
        const tab = core.require<BrowserTab>('browserTabs', input.id);
        if (command === 'browser.agentAction' && tab.takeover)
          throw new Error('You control this page. Agent input is blocked.');
        const page = await this.page(input.id);
        if (
          command === 'browser.agentAction' &&
          core.require<BrowserTab>('browserTabs', input.id).takeover
        )
          throw new Error('You control this page. Agent input is blocked.');
        const target = input.ref ? page.locator(`[data-agentdesk-ref="${input.ref}"]`) : undefined;
        if (input.kind === 'click') {
          if (target) await target.click({ timeout: 3000 });
          else if (input.x !== undefined && input.y !== undefined)
            await page.mouse.click(input.x, input.y);
          else throw new Error('Click needs a ref or coordinates');
        }
        if (input.kind === 'type') {
          if (target) {
            const safe = await target.evaluate(
              (el: any) =>
                !['password', 'hidden'].includes(el.type) &&
                !/(otp|one-time|credit|card|cvv|secret)/i.test(
                  [el.name, el.id, el.autocomplete].join(' '),
                ),
            );
            if (!safe) throw new Error('Sensitive fields require a secure native handoff');
            await target.fill(input.text || '', { timeout: 3000 });
          } else {
            const safe = await page.evaluate(() => {
              const el = document.activeElement as HTMLInputElement | null;
              return (
                !!el &&
                ['INPUT', 'TEXTAREA'].includes(el.tagName) &&
                !['password', 'hidden'].includes(el.type) &&
                !/(otp|one-time|credit|card|cvv|secret)/i.test(
                  [el.name, el.id, el.autocomplete].join(' '),
                )
              );
            });
            if (!safe)
              throw new Error('Focus an ordinary text field first. Sensitive fields are blocked.');
            await page.keyboard.insertText(input.text || '');
          }
        }
        if (input.kind === 'press') await page.keyboard.press(input.key || 'Enter');
        if (input.kind === 'back')
          await page.goBack({ waitUntil: 'domcontentloaded', timeout: 10000 });
        if (input.kind === 'forward')
          await page.goForward({ waitUntil: 'domcontentloaded', timeout: 10000 });
        if (input.kind === 'reload')
          await page.reload({ waitUntil: 'domcontentloaded', timeout: 10000 });
        if (input.kind === 'scroll') await page.mouse.wheel(0, input.y || 500);
        await page.waitForTimeout(120);
        const old = core.store.get<BrowserTab>('browserTabs', input.id);
        if (old)
          core.store.put('browserTabs', {
            ...old,
            url: page.url() === 'about:blank' ? old.url : page.url(),
            title: await page.title(),
          });
        return { ok: true };
      });
  }
  async launch() {
    if (this.browser?.isConnected()) return this.browser;
    if (this.launching) return this.launching;
    this.launching = (async () => {
      try {
        const { chromium: playwright } = await import('playwright-core');
        const { chromiumOptions } = await import('./chromium');
        this.browser = await playwright.launch(await chromiumOptions());
        return this.browser;
      } catch {
        throw new Error(
          'Chromium could not start. Install the optional browser runtime; native browser features are coming soon.',
        );
      } finally {
        this.launching = undefined;
      }
    })();
    return this.launching;
  }

  async page(id: string): Promise<Page> {
    if (this.closed) throw new Error('Browser is shutting down');
    const pending = this.pending.get(id);
    if (pending) return pending;
    const promise = this.createPage(id).finally(() => this.pending.delete(id));
    this.pending.set(id, promise);
    return promise;
  }
  async context(agentId: string): Promise<BrowserContext> {
    const existing = this.contexts.get(agentId);
    if (existing) return existing;
    const pending = this.pendingContexts.get(agentId);
    if (pending) return pending;
    const promise = (async () => {
      const browser = await this.launch();
      const context = await browser.newContext({
        viewport: { width: 1200, height: 800 },
        acceptDownloads: false,
        serviceWorkers: 'block',
      });
      if (this.closed || !this.core.store.get('agents', agentId)) {
        await context.close();
        throw new Error('Agent is no longer available');
      }
      this.contexts.set(agentId, context);
      return context;
    })().finally(() => this.pendingContexts.delete(agentId));
    this.pendingContexts.set(agentId, promise);
    return promise;
  }
  private async createPage(id: string) {
    const tab = this.core.require<BrowserTab>('browserTabs', id);
    const existing = this.pages.get(id);
    if (existing && !existing.isClosed()) return existing;
    const context = await this.context(tab.agentId);
    this.core.require('browserTabs', id);
    const page = await context.newPage();
    page.on('dialog', (dialog) => void dialog.dismiss());
    page.on('popup', (popup) => void popup.close());
    this.pages.set(id, page);
    await this.goto(page, tab.url);
    const latest = this.core.store.get<BrowserTab>('browserTabs', id);
    if (!latest) {
      await page.close();
      throw new Error('Browser tab was closed');
    }
    this.core.store.put('browserTabs', { ...latest, title: await page.title() });
    return page;
  }
  async goto(page: Page, url: string) {
    if (url === 'agentdesk://welcome') await page.setContent(welcome);
    else {
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
      } catch {
        throw new Error(
          'This page could not be reached. The host network may restrict this address.',
        );
      }
    }
  }
  async refs(page: Page) {
    return page.locator('a,button,input,textarea,select,h1,h2,p').evaluateAll((elements) =>
      elements.slice(0, 200).map((el, index) => {
        const ref = `e${index}`;
        el.setAttribute('data-agentdesk-ref', ref);
        const input = el as HTMLInputElement;
        const sensitive =
          ['password', 'hidden'].includes(input.type) ||
          /(otp|one-time|credit|card|cvv|secret)/i.test(
            [input.name, input.id, input.autocomplete].join(' '),
          );
        return {
          ref,
          tag: el.tagName.toLowerCase(),
          text: sensitive
            ? '[protected field]'
            : (
                el.textContent ||
                el.getAttribute('placeholder') ||
                el.getAttribute('aria-label') ||
                ''
              )
                .trim()
                .slice(0, 300),
        };
      }),
    );
  }
  async close() {
    this.closed = true;
    this.core.events.off('change', this.cleanup);
    if (this.launching) await this.launching.catch(() => {});
    await this.browser?.close();
    this.pages.clear();
    this.contexts.clear();
  }
}
const welcome = `<!doctype html><html lang="en"><head><title>A little room to explore</title><style>*{box-sizing:border-box}body{margin:0;background:#f3f0e9;color:#333c35;font-family:system-ui;padding:60px 85px}nav{display:flex;justify-content:space-between;font-size:14px;border-bottom:1px solid #333c351a;padding-bottom:25px}.logo{font-weight:650;font-size:19px}main{max-width:700px;margin:95px auto}small{font-size:10px;letter-spacing:3px;color:#768375}h1{font-size:59px;font-weight:500;letter-spacing:-3px;line-height:1.05;margin:20px 0 25px}p{font-size:17px;line-height:1.9;color:#788175}form{display:flex;gap:10px;margin-top:35px}input{border:1px solid #d7dace;border-radius:8px;background:#fff9;padding:15px 18px;font:inherit;flex:1}button{border:0;background:#405c4a;color:#f7f7ec;padding:14px 20px;border-radius:8px;font:inherit;cursor:pointer}footer{font-size:11px;color:#929b8f;margin-top:90px}.leaf{font-size:55px;float:right;color:#809677}#result{font-size:17px;font-weight:500;color:#405c4a;margin-top:20px}</style></head><body><nav><span class="logo">✳ little field</span><span>An AgentDesk browser playground</span></nav><main><span class="leaf">✳</span><small>ROOM TO WANDER</small><h1>Good ideas grow<br>with a little space.</h1><p>This is a real page, in a real Chromium browser.<br>Try the form below, or head somewhere new.</p><form onsubmit="event.preventDefault();document.getElementById('result').textContent='A little more '+document.getElementById('idea').value+'. That sounds like a good start.'"><input id="idea" placeholder="What would you like more of?" aria-label="Your idea"/><button>Plant an idea →</button></form><div id="result"></div><footer>Made here, for exploring. No data leaves this page.</footer></main></body></html>`;
