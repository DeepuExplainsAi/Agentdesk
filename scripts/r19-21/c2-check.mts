// C2 on-screen check, run against a dev build (the hook is absent under --production).
// Fresh data dir and fresh browser profile. Owner password is generated per run and never written out.
// Steps: create owner, save a CLI runner, force a held lease, release it (checked against the audit
// table), force a hold again, restart the API mid-hold, and check the state after restart.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';

const API = 3001;
const TSX = 'node_modules/.bin/tsx';
const VITE = 'node_modules/.bin/vite';
const WEB = 'http://127.0.0.1:5173';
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
const children: ChildProcess[] = [];

function startApi(): ChildProcess {
  const child = spawn(TSX, ['server/index.ts'], {
    detached: true,
    env: {
      ...process.env,
      AGENTDESK_DEV_TEST_HOOKS: '1',
      AGENTDESK_ENV_FILE: 'none',
      AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1',
      AGENTDESK_ADAPTERS_DISABLE_DETECTION: '1',
      AGENTDESK_DATA_DIR: DATA,
      PORT: String(API),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);
  return child;
}
async function waitFor(url: string, ms = 60000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      if ((await fetch(url)).status < 500) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('timeout waiting for ' + url);
}
const killGroup = (pid: number, signal: NodeJS.Signals) => {
  try {
    process.kill(-pid, signal);
  } catch {
    /* group already gone */
  }
};
const stop = async (child: ChildProcess) => {
  if (child.pid === undefined) return;
  killGroup(child.pid, 'SIGTERM');
  await new Promise((r) => setTimeout(r, 1500));
  killGroup(child.pid, 'SIGKILL');
};

let api = startApi();
await waitFor(`http://127.0.0.1:${API}/api/health`);
const vite = spawn(VITE, ['--host', '0.0.0.0', '--port', '5173', '--strictPort'], {
  detached: true,
  stdio: ['ignore', 'pipe', 'pipe'],
});
children.push(vite);
await waitFor(WEB);
say(`api pid up on ${API}; vite on 5173; data dir fresh`);

const browser = await chromium.launch(await chromiumOptions());
let ok = false;
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: { Origin: WEB },
  });
  const page = await context.newPage();
  page.on('dialog', (d) => void d.accept());
  await page.goto(WEB, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Email').waitFor({ timeout: 90000 });
  await page.getByLabel('Email').fill('owner@example.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create owner' }).click();
  await page.waitForFunction(
    () => !document.body.innerText.includes('Create owner account'),
    null,
    {
      timeout: 30000,
    },
  );
  say('fresh profile: owner created through the first-run form');
  // First-run welcome: leave it through the subscription path, which opens Providers.
  const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
  try {
    await welcome.waitFor({ timeout: 15000 });
    await welcome.click();
    say('onboarding left through "Use my AI subscription"');
  } catch {
    say('no onboarding dialog shown');
  }

  const csrf: string = await page.evaluate(async () => {
    const s = await (await fetch('/api/session')).json();
    return s.csrf || '';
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
      { command, input, csrf },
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
  await page
    .locator('button', { has: page.locator('.rail-tooltip', { hasText: /^Providers$/ }) })
    .first()
    .click();
  await page.getByRole('button', { name: 'Command providers & accounts' }).first().click();
  await page.getByText('Command provider manager').waitFor({ timeout: 15000 });
  try {
    await page.getByText("A turn's process could not be proven stopped", { exact: false }).waitFor({
      timeout: 20000,
    });
  } catch (error) {
    await page.screenshot({ path: `${shots}/c2-debug.png` });
    console.log('DEBUG text:', (await page.innerText('main')).slice(0, 1500));
    throw error;
  }
  await page.getByRole('button', { name: 'Release held lease' }).waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Release held lease' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${shots}/c2-1-held.png` });
  say('on screen (fresh profile): held-lease line and "Release held lease" button shown');

  await page.getByRole('button', { name: 'Release held lease' }).click();
  await page.getByText("A turn's process could not be proven stopped", { exact: false }).waitFor({
    state: 'detached',
    timeout: 20000,
  });
  await page.screenshot({ path: `${shots}/c2-2-released.png` });
  const db1 = new DatabaseSync(join(DATA, 'agentdesk.db'));
  const rel = db1
    .prepare("SELECT actor, target, outcome FROM audit_log WHERE action='runner.lease.released'")
    .all();
  db1.close();
  say(
    `on screen: released, line gone; audit rows for runner.lease.released: ${JSON.stringify(rel)}`,
  );

  await call('dev.forceLeaseHold', { id: providerId });
  await page.getByRole('button', { name: 'Release held lease' }).waitFor({ timeout: 20000 });
  await page.getByRole('button', { name: 'Release held lease' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${shots}/c2-3-held-before-restart.png` });
  say('held again before restart');

  await stop(api);
  api = startApi();
  await waitFor(`http://127.0.0.1:${API}/api/health`);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page
    .locator('button', { has: page.locator('.rail-tooltip', { hasText: /^Providers$/ }) })
    .first()
    .click();
  await page.getByRole('button', { name: 'Command providers & accounts' }).first().click();
  await page.getByText('Command provider manager').waitFor({ timeout: 15000 });
  await page.waitForTimeout(4000);
  const stillHeld = await page.getByRole('button', { name: 'Release held lease' }).count();
  await page.getByRole('button', { name: 'Detect Held test runner' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${shots}/c2-4-after-restart.png` });
  say(`after restart mid-hold: "Release held lease" count = ${stillHeld} (expected 0)`);
  ok = stillHeld === 0;
} finally {
  await browser.close();
  for (const child of children) await stop(child);
  rmSync(DATA, { recursive: true, force: true });
}
writeFileSync(
  notes,
  `# C2 on-screen check\n\nRun: npx tsx scripts/r19-21/c2-check.mts\n\n${log.map((l) => '- ' + l).join('\n')}\n\nResult: ${ok ? 'PASS' : 'FAIL'}\n`,
);
console.log(ok ? 'PASS c2 on-screen' : 'FAIL c2 on-screen');
process.exitCode = ok ? 0 : 1;
