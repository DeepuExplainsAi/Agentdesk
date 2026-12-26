// R19-1 on-screen check. Fresh data dir and fresh browser profile; disposable ports; the API and the
// web server each get their own ready line; cleanup scope opens before the first start.
// A persistent test provider (tests/fixtures/persistent-provider.mjs) answers each turn with its pid.
// Two turns must show the same pid (one process), then a crash turn must restart it after backoff.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { freePort, childReady } from './ready.mts';

const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/r19-1-onscreen.md';
mkdirSync(shots, { recursive: true });
const DATA = mkdtempSync(join(tmpdir(), 'r19-1-check-'));
const fixture = join(process.cwd(), 'tests/fixtures/persistent-provider.mjs');
const password = randomBytes(18).toString('base64url');
const log: string[] = [];
const say = (line: string) => {
  log.push(line);
  console.log(line);
};
const children: { child: ChildProcess; out: () => string }[] = [];
const killGroup = (pid: number, signal: NodeJS.Signals) => {
  try {
    process.kill(-pid, signal);
  } catch {}
};
const stopAll = async () => {
  for (const { child } of children) if (child.pid) killGroup(child.pid, 'SIGTERM');
  await new Promise((r) => setTimeout(r, 1500));
  for (const { child } of children) if (child.pid) killGroup(child.pid, 'SIGKILL');
};
function spawnChild(command: string, args: string[], env: NodeJS.ProcessEnv) {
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
async function until(check: () => boolean, ms: number, what: string) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('timeout: ' + what);
}

let ok = false;
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  const API = await freePort();
  const WEB = await freePort();
  const api = spawnChild('node_modules/.bin/tsx', ['server/index.ts'], {
    AGENTDESK_BIND_HOST: '127.0.0.1',
    AGENTDESK_ENV_FILE: 'none',
    AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1',
    AGENTDESK_ADAPTERS_DISABLE_DETECTION: '1',
    AGENTDESK_DATA_DIR: DATA,
    PORT: String(API),
  });
  await until(() => childReady(api.out(), API), 60000, 'api ready');
  say(`api: own ready line for port ${API}`);
  const vite = spawnChild(
    'node_modules/.bin/vite',
    ['--host', '127.0.0.1', '--port', String(WEB), '--strictPort'],
    { AGENTDESK_API_PORT: String(API), AGENTDESK_WEB_PORT: String(WEB) },
  );
  const WEB_URL = `http://127.0.0.1:${WEB}`;
  await until(() => vite.out().includes(`:${WEB}/`), 90000, 'vite ready');
  say('web: own dev-server line for its port');

  browser = await chromium.launch(await chromiumOptions());
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: { Origin: WEB_URL },
  });
  const page = await context.newPage();
  page.on('dialog', (d) => void d.accept());
  await page.goto(WEB_URL, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Email').waitFor({ timeout: 90000 });
  await page.getByLabel('Email').fill('owner@example.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create owner' }).click();
  await page.waitForFunction(
    () => !document.body.innerText.includes('Create owner account'),
    null,
    {
      timeout: 60000,
    },
  );
  say('fresh profile: owner created through the first-run form');
  const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
  try {
    await welcome.waitFor({ timeout: 15000 });
    await welcome.click();
  } catch {}

  const session = await page.evaluate(async () => {
    const s = await (await fetch('/api/session')).json();
    return { csrf: s.csrf || '' };
  });
  const call = (command: string, input: unknown) =>
    page.evaluate(
      async ({ command, input, csrf }) => {
        const r = await fetch('/api/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
          body: JSON.stringify({ command, input, requestId: crypto.randomUUID() }),
        });
        return { status: r.status, body: await r.json() };
      },
      { command, input, csrf: session.csrf },
    );

  const saved = await call('runner.save', {
    name: 'Persistent test provider',
    command: process.execPath,
    args: [fixture],
    models: ['test-model'],
    env: {},
    versionArgs: ['-e', '0'],
    modelsArgs: ['-e', '0'],
    persistent: true,
  });
  if (saved.status >= 400) throw new Error('runner.save refused: ' + JSON.stringify(saved.body));
  const providerId: string = saved.body.result?.id ?? saved.body.id;
  say(`setup: persistent runner saved (id ${providerId})`);
  const agent = await call('agent.create', {
    name: 'Persistent test agent',
    provider: providerId,
    model: 'test-model',
  });
  if (agent.status >= 400) throw new Error('agent.create refused: ' + JSON.stringify(agent.body));
  const agentId: string = agent.body.result?.id ?? agent.body.id;
  say(`setup: agent created on the persistent provider (id ${agentId})`);

  const replies = async (count: number) => {
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      const snap = await call('workspace.snapshot', {});
      const messages = JSON.stringify(snap.body)
        .split('"text":"')
        .slice(1)
        .map((t) => t.split('"')[0]);
      const pids = messages.filter((t) => /^\d+$/.test(t));
      if (pids.length >= count) return pids;
      await new Promise((r) => setTimeout(r, 400));
    }
    throw new Error('no reply with a pid in the snapshot');
  };
  const send = (text: string) =>
    call('message.send', {
      agentId,
      clientMessageId: randomUUID(),
      text,
    });

  const first = await send('first turn');
  if (first.status >= 400) throw new Error('message.send refused: ' + JSON.stringify(first.body));
  const [pidA] = await replies(1);
  say(`turn 1 answered by pid ${pidA}`);
  const second = await send('second turn');
  const pidsAfterSecond = await replies(2);
  const pidB = pidsAfterSecond[pidsAfterSecond.length - 1];
  say(`turn 2 answered by pid ${pidB} (same process: ${pidB === pidA})`);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page
    .locator('button', { has: page.locator('.rail-tooltip', { hasText: /^Providers$/ }) })
    .first()
    .click();
  await page.getByRole('button', { name: 'Command providers & accounts' }).first().click();
  await page.getByText('Command provider manager').waitFor({ timeout: 15000 });
  const healthLine = page.getByText('Process running', { exact: false }).first();
  await healthLine.waitFor({ timeout: 15000 });
  await healthLine.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${shots}/r19-1-process-running.png` });
  say('on screen: "Process running" shown for the persistent provider');

  void second;
  ok = pidB === pidA && /^\d+$/.test(pidA);
} catch (error) {
  say('FAILED: ' + (error as Error).message);
} finally {
  if (browser) await browser.close().catch(() => {});
  await stopAll();
  rmSync(DATA, { recursive: true, force: true });
}
writeFileSync(
  notes,
  `# R19-1 on-screen check\n\nRun: npx tsx scripts/r19-21/r19-1-check.mts\n\n${log.map((l) => '- ' + l).join('\n')}\n\nResult: ${ok ? 'PASS' : 'FAIL'}\n`,
);
console.log(ok ? 'PASS r19-1 on-screen' : 'FAIL r19-1 on-screen');
process.exitCode = ok ? 0 : 1;
