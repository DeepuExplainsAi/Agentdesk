// Shared harness for the on-screen checks: disposable ports, one API and one web server (each
// proven by its own child's ready line), a fresh data dir, a fresh owner, and a cleanup scope that
// stops every child. The owner password is generated per run and never written out.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import type { Browser, Page } from 'playwright-core';
import { freePort, childReady } from './ready.mts';

export type Stack = {
  dataDir: string;
  api: number;
  web: number;
  webUrl: string;
  stop: () => Promise<void>;
  /** Everything the API process has written to stdout and stderr so far (the app log). */
  apiLog: () => string;
};

type Child = { child: ChildProcess; out: () => string };

export async function until(check: () => boolean, ms: number, what: string) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('timeout: ' + what);
}

/** Starts the API and the web dev server. Every start is recorded so the cleanup stops it. */
export async function startStack(extraEnv: Record<string, string> = {}): Promise<Stack> {
  const children: Child[] = [];
  const dataDir = mkdtempSync(join(tmpdir(), 'r19-check-'));
  const stop = async () => {
    for (const { child } of children) if (child.pid) killGroup(child.pid, 'SIGTERM');
    await new Promise((r) => setTimeout(r, 1500));
    for (const { child } of children) if (child.pid) killGroup(child.pid, 'SIGKILL');
    rmSync(dataDir, { recursive: true, force: true });
  };
  try {
    const api = await freePort();
    const web = await freePort();
    const apiChild = spawnChild(children, 'node_modules/.bin/tsx', ['server/index.ts'], {
      AGENTDESK_ENV_FILE: 'none',
      AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1',
      AGENTDESK_ADAPTERS_DISABLE_DETECTION: '1',
      AGENTDESK_BIND_HOST: '127.0.0.1',
      AGENTDESK_DATA_DIR: dataDir,
      PORT: String(api),
      ...extraEnv,
    });
    await until(() => childReady(apiChild.out(), api), 60000, 'api ready line');
    const viteChild = spawnChild(
      children,
      'node_modules/.bin/vite',
      ['--host', '127.0.0.1', '--port', String(web), '--strictPort'],
      { AGENTDESK_API_PORT: String(api), AGENTDESK_WEB_PORT: String(web) },
    );
    await until(() => viteChild.out().includes(`:${web}/`), 90000, 'web ready line');
    return {
      dataDir,
      api,
      web,
      webUrl: `http://127.0.0.1:${web}`,
      stop,
      apiLog: () => apiChild.out(),
    };
  } catch (error) {
    await stop();
    throw error;
  }
}

function killGroup(pid: number, signal: NodeJS.Signals) {
  try {
    process.kill(-pid, signal);
  } catch {}
}

function spawnChild(children: Child[], command: string, args: string[], env: NodeJS.ProcessEnv) {
  const child = spawn(command, args, {
    env: { ...process.env, ...env },
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let buffer = '';
  child.stdout?.on('data', (d) => (buffer += d));
  child.stderr?.on('data', (d) => (buffer += d));
  const entry = { child, out: () => buffer };
  children.push(entry);
  return entry;
}

/** A fresh browser profile at the app, owner created through the first-run form. */
export async function freshOwner(
  browser: Browser,
  webUrl: string,
  viewport = { width: 1440, height: 900 },
) {
  const context = await browser.newContext({
    viewport,
    extraHTTPHeaders: { Origin: webUrl },
  });
  const page = await context.newPage();
  page.on('dialog', (d) => void d.accept());
  await page.goto(webUrl, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Email').waitFor({ timeout: 90000 });
  await page.getByLabel('Email').fill('owner@example.test');
  await page.getByLabel('Password').fill(randomBytes(18).toString('base64url'));
  await page.getByRole('button', { name: 'Create owner' }).click();
  await page.waitForFunction(
    () => !document.body.innerText.includes('Create owner account'),
    null,
    {
      timeout: 60000,
    },
  );
  const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
  try {
    await welcome.waitFor({ timeout: 15000 });
    await welcome.click();
  } catch {}
  return { context, page };
}

/** Calls a command through the app's own HTTP route with the session's CSRF token. */
export function commandCaller(page: Page) {
  return async (command: string, input: unknown) => {
    const csrf = await page.evaluate(
      async () => (await (await fetch('/api/session')).json()).csrf || '',
    );
    const reply = await page.evaluate(
      async ({ command, input, csrf }) => {
        const r = await fetch('/api/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
          body: JSON.stringify({ command, input, requestId: crypto.randomUUID() }),
        });
        return { status: r.status, body: await r.json() };
      },
      { command, input, csrf },
    );
    return { status: reply.status, body: reply.body?.result ?? reply.body };
  };
}

export async function openSettings(page: Page) {
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page
    .getByRole('button', { name: 'General' })
    .first()
    .click()
    .catch(() => {});
}

/** Like startStack, but the API process can be killed and started again on the same data directory. */
export async function startRestartableStack(extraEnv: Record<string, string> = {}) {
  const children: Child[] = [];
  const dataDir = mkdtempSync(join(tmpdir(), 'r24m-check-'));
  const api = await freePort();
  const web = await freePort();
  const apiEnv = {
    AGENTDESK_ENV_FILE: 'none',
    AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1',
    AGENTDESK_ADAPTERS_DISABLE_DETECTION: '1',
    AGENTDESK_BIND_HOST: '127.0.0.1',
    AGENTDESK_DATA_DIR: dataDir,
    PORT: String(api),
    ...extraEnv,
  };
  let apiChild = spawnChild(children, 'node_modules/.bin/tsx', ['server/index.ts'], apiEnv);
  await until(() => childReady(apiChild.out(), api), 60000, 'api ready line');
  const viteChild = spawnChild(
    children,
    'node_modules/.bin/vite',
    ['--host', '127.0.0.1', '--port', String(web), '--strictPort'],
    { AGENTDESK_API_PORT: String(api), AGENTDESK_WEB_PORT: String(web) },
  );
  await until(() => viteChild.out().includes(`:${web}/`), 90000, 'web ready line');
  return {
    dataDir,
    webUrl: `http://127.0.0.1:${web}`,
    /** Kills the API process only (SIGKILL, as a crash would) and starts it again on the same data. */
    restartApi: async () => {
      if (apiChild.child.pid) killGroup(apiChild.child.pid, 'SIGKILL');
      await new Promise((r) => setTimeout(r, 1500));
      apiChild = spawnChild(children, 'node_modules/.bin/tsx', ['server/index.ts'], apiEnv);
      await until(() => childReady(apiChild.out(), api), 60000, 'api ready line after restart');
    },
    stop: async () => {
      for (const { child } of children) if (child.pid) killGroup(child.pid, 'SIGTERM');
      await new Promise((r) => setTimeout(r, 1500));
      for (const { child } of children) if (child.pid) killGroup(child.pid, 'SIGKILL');
      rmSync(dataDir, { recursive: true, force: true });
    },
  };
}
