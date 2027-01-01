// C2 on-screen check, run against a dev build (the hook is absent under --production).
// Disposable free ports for the API and the web server; each is ready only from its own child's output.
// Fresh data dir and fresh browser profile. The owner password is generated per run and never written out.
// Cleanup scope opens before the first start and stops every child that was started.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { freePort, childReady } from './ready.mts';
import { releaseRowProblems } from './release-audit.mts';

const TSX = 'node_modules/.bin/tsx';
const VITE = 'node_modules/.bin/vite';
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/c2-onscreen.md';
mkdirSync(shots, { recursive: true });
const DATA = mkdtempSync(join(tmpdir(), 'c2-check-'));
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
  } catch {
    /* group already gone */
  }
};
const stopAll = async () => {
  for (const { child } of children) if (child.pid !== undefined) killGroup(child.pid, 'SIGTERM');
  await new Promise((r) => setTimeout(r, 1500));
  for (const { child } of children) if (child.pid !== undefined) killGroup(child.pid, 'SIGKILL');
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
  // Ports and the API process are chosen inside the cleanup scope.
  const API = await freePort();
  const WEB = await freePort();
  const apiEnv = {
    AGENTDESK_DEV_TEST_HOOKS: '1',
    AGENTDESK_BIND_HOST: '127.0.0.1',
    AGENTDESK_ENV_FILE: 'none',
    AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1',
    AGENTDESK_ADAPTERS_DISABLE_DETECTION: '1',
    AGENTDESK_DATA_DIR: DATA,
    PORT: String(API),
  };
  const startApi = async () => {
    const api = spawnChild(TSX, ['server/index.ts'], apiEnv);
    await until(() => childReady(api.out(), API), 60000, 'api ready line for port ' + API);
    return api;
  };
  let api = await startApi();
  say(`api: own ready line for port ${API}; web port ${WEB} chosen free`);
  const vite = spawnChild(VITE, ['--host', '127.0.0.1', '--port', String(WEB), '--strictPort'], {
    AGENTDESK_API_PORT: String(API),
    AGENTDESK_WEB_PORT: String(WEB),
  });
  const WEB_URL = `http://127.0.0.1:${WEB}`;
  await until(
    () => vite.out().includes(`${WEB_URL}/`) || vite.out().includes(`:${WEB}/`),
    90000,
    'vite ready',
  );
  say('web: own dev-server line for its port');

  browser = await chromium.launch(await chromiumOptions());
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: { Origin: WEB_URL },
  });
  const page = await context.newPage();
  page.on('dialog', (d) => void d.accept());
  const startedAt = Date.now();
  await page.goto(WEB_URL, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Email').waitFor({ timeout: 90000 });
  await page.getByLabel('Email').fill('owner@example.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create owner' }).click();
  await page.waitForFunction(
    () => !document.body.innerText.includes('Create owner account'),
    null,
    { timeout: 60000 },
  );
  say('fresh profile: owner created through the first-run form');

  const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
  try {
    await welcome.waitFor({ timeout: 15000 });
    await welcome.click();
    say('onboarding left through "Use my AI subscription"');
  } catch {
    say('no onboarding dialog shown');
  }

  const session = await page.evaluate(async () => {
    const s = await (await fetch('/api/session')).json();
    return { csrf: s.csrf || '', owner: s.user?.id || '' };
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
    name: 'Held test runner',
    command: '/bin/sh',
    args: [],
    models: ['test-model'],
    env: {},
    versionArgs: ['-c', 'echo 1'],
    modelsArgs: ['-c', 'echo m'],
  });
  if (saved.status >= 400) throw new Error('runner.save refused: ' + JSON.stringify(saved.body));
  const providerId = saved.body.result?.id ?? saved.body.id;
  say(`setup: CLI runner saved (id ${providerId})`);

  const forced = await call('dev.forceLeaseHold', { id: providerId });
  if (forced.status >= 400) throw new Error('hook refused: ' + JSON.stringify(forced.body));
  const openManager = async () => {
    await page
      .locator('button', { has: page.locator('.rail-tooltip', { hasText: /^Providers$/ }) })
      .first()
      .click();
    await page.getByRole('button', { name: 'Command providers & accounts' }).first().click();
    await page.getByText('Command provider manager').waitFor({ timeout: 15000 });
  };
  await openManager();
  const heldLine = page.getByText("A turn's process could not be proven stopped", { exact: false });
  const releaseButton = page.getByRole('button', { name: 'Release held lease' });
  await heldLine.waitFor({ timeout: 20000 });
  await releaseButton.waitFor({ timeout: 5000 });
  await releaseButton.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${shots}/c2-1-held.png` });
  say('on screen (fresh profile): held-lease line and "Release held lease" button shown');

  await releaseButton.click();
  await heldLine.waitFor({ state: 'detached', timeout: 20000 });
  await page.screenshot({ path: `${shots}/c2-2-released.png` });
  const db1 = new DatabaseSync(join(DATA, 'agentdesk.db'));
  const rows = db1
    .prepare('SELECT actor, action, target, decision, created_at FROM audit_log')
    .all() as any[];
  db1.close();
  const problems = releaseRowProblems(rows as any, {
    owner: session.owner,
    provider: providerId,
    startedAt,
  });
  say(
    `release row: actor=${session.owner} target=${providerId} decision=allowed; problems=${JSON.stringify(problems)}`,
  );
  if (problems.length) throw new Error('release audit row wrong: ' + problems.join('; '));

  await call('dev.forceLeaseHold', { id: providerId });
  await releaseButton.waitFor({ timeout: 20000 });
  await releaseButton.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${shots}/c2-3-held-before-restart.png` });
  say('held again before restart');

  killGroup(api.child.pid!, 'SIGTERM');
  await new Promise((r) => setTimeout(r, 1500));
  api = await startApi();
  say(`api restarted on port ${API}: its own ready line`);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await openManager();
  await page.waitForTimeout(4000);
  const stillHeld = await releaseButton.count();
  await page.screenshot({ path: `${shots}/c2-4-after-restart.png` });
  say(`after restart mid-hold: "Release held lease" count = ${stillHeld} (expected 0)`);
  ok = stillHeld === 0 && problems.length === 0;
} catch (error) {
  say('FAILED: ' + (error as Error).message);
} finally {
  if (browser) await browser.close().catch(() => {});
  await stopAll();
  rmSync(DATA, { recursive: true, force: true });
}
writeFileSync(
  notes,
  `# C2 on-screen check\n\nRun: npx tsx scripts/r19-21/c2-check.mts\n\n${log.map((l) => '- ' + l).join('\n')}\n\nResult: ${ok ? 'PASS' : 'FAIL'}\n`,
);
console.log(ok ? 'PASS c2 on-screen' : 'FAIL c2 on-screen');
process.exitCode = ok ? 0 : 1;
