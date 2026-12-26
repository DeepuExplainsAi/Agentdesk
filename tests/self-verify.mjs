// Self-verification run: starts the mock emulator and the app server, runs API checks against both, records
// 5xx responses and uncaught exceptions in the app log, and stops every background process group on exit.
// Browser checks run only when a Chromium binary is present; otherwise they are reported as blocked, not passed.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMockEmulator, MOCK_TOKEN } from './mock-emulator.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP_PORT = Number(process.env.SELF_VERIFY_APP_PORT ?? 3801);
const MOCK_PORT = Number(process.env.SELF_VERIFY_MOCK_PORT ?? 4010);
const APP = `http://127.0.0.1:${APP_PORT}`;
const MOCK = `http://127.0.0.1:${MOCK_PORT}`;
const EMAIL = 'verify@example.test';
const PASSWORD = 'verify-password-0001';

const results = [];
const appLog = [];
let appProcess = null;

function record(name, pass, detail = '') {
  results.push({ name, pass, detail });
}

function blocked(name, reason) {
  results.push({ name, pass: null, detail: reason });
}

async function request(base, path, init = {}) {
  const res = await fetch(base + path, {
    signal: AbortSignal.timeout(10000),
    redirect: 'manual',
    ...init,
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, text };
}

function json(body) {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}

async function waitFor(url, ms) {
  const deadline = Date.now() + ms;
  for (;;) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.status < 500) return true;
    } catch {
      // not listening yet
    }
    if (Date.now() > deadline) return false;
    await new Promise((r) => setTimeout(r, 500));
  }
}

function stopApp() {
  if (!appProcess || appProcess.exitCode !== null) return;
  try {
    process.kill(-appProcess.pid, 'SIGTERM');
  } catch {
    // already gone
  }
}

async function main() {
  const dataDir = mkdtempSync(join(tmpdir(), 'ad-self-verify-'));
  const mock = createMockEmulator();
  await new Promise((resolve) => mock.server.listen(MOCK_PORT, '127.0.0.1', resolve));

  const tsx = join(root, 'node_modules', '.bin', 'tsx');
  appProcess = spawn(tsx, ['server/index.ts', '--production'], {
    cwd: root,
    detached: true,
    env: {
      ...process.env,
      PORT: String(APP_PORT),
      AGENTDESK_BIND_HOST: '127.0.0.1',
      AGENTDESK_DATA_DIR: dataDir,
      AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1',
      AGENTDESK_ENV_FILE: 'none',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const collect = (chunk) => {
    for (const line of String(chunk).split('\n')) if (line.trim()) appLog.push(line);
  };
  appProcess.stdout.on('data', collect);
  appProcess.stderr.on('data', collect);

  try {
    const up = await waitFor(`${APP}/healthz`, 90000);
    record('app starts and answers /healthz', up, up ? '' : 'no answer within 90 s');
    record('mock emulator answers /health', (await request(MOCK, '/health')).status === 200);

    if (up) {
      const health = await request(APP, '/healthz');
      record(
        'GET /healthz is public and ok',
        health.status === 200 && JSON.parse(health.text).ok === true,
        `status ${health.status}`,
      );

      const session0 = await request(APP, '/api/session');
      const s0 = session0.status === 200 ? JSON.parse(session0.text) : {};
      record(
        'fresh database reports setup required and no user',
        session0.status === 200 && s0.setupRequired === true && s0.user === null,
        `status ${session0.status}`,
      );

      const apiHealthAnon = await request(APP, '/api/health');
      record(
        '/api/health without a session is refused (401)',
        apiHealthAnon.status === 401,
        `status ${apiHealthAnon.status}`,
      );
      const schemaAnon = await request(APP, '/api/schema');
      record(
        '/api/schema without a session is refused (401)',
        schemaAnon.status === 401,
        `status ${schemaAnon.status}`,
      );

      const setup = await request(APP, '/api/auth/setup', {
        ...json({ email: EMAIL, password: PASSWORD }),
        headers: { 'content-type': 'application/json', origin: APP },
      });
      record(
        'first-run setup creates the owner account',
        setup.status === 200,
        `status ${setup.status} ${setup.text.slice(0, 120)}`,
      );

      const login = await request(APP, '/api/auth/login', {
        ...json({ email: EMAIL, password: PASSWORD }),
        headers: { 'content-type': 'application/json', origin: APP },
      });
      const cookie = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
      record(
        'login with the owner account sets a session cookie',
        login.status === 200 && cookie.length > 0,
        `status ${login.status}`,
      );

      const sessionIn = await request(APP, '/api/session', { headers: { cookie } });
      const s1 = sessionIn.status === 200 ? JSON.parse(sessionIn.text) : {};
      record(
        'session with the cookie identifies the owner',
        sessionIn.status === 200 && s1.user?.email === EMAIL,
        `status ${sessionIn.status}`,
      );

      const schema = await request(APP, '/api/schema', { headers: { cookie } });
      record(
        'GET /api/schema with a session returns JSON',
        schema.status === 200 && schema.headers.get('content-type')?.includes('json') === true,
        `status ${schema.status}`,
      );
      const apiHealth = await request(APP, '/api/health', { headers: { cookie } });
      record(
        'GET /api/health with a session returns ok',
        apiHealth.status === 200,
        `status ${apiHealth.status}`,
      );

      const badLogin = await request(APP, '/api/auth/login', {
        ...json({ email: EMAIL, password: 'wrong-password-000' }),
        headers: { 'content-type': 'application/json', origin: APP },
      });
      record(
        'wrong password is refused without a 5xx',
        badLogin.status >= 400 && badLogin.status < 500,
        `status ${badLogin.status}`,
      );

      const crossOrigin = await request(APP, '/api/auth/login', {
        ...json({ email: EMAIL, password: PASSWORD }),
        headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
      });
      record(
        'cross-origin sign-in is refused (403)',
        crossOrigin.status === 403,
        `status ${crossOrigin.status}`,
      );

      const hook = await request(APP, '/routine-hooks/does-not-exist', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      });
      record(
        'unknown routine webhook is refused without a 5xx',
        hook.status < 500,
        `status ${hook.status}`,
      );
      const badJson = await request(APP, '/api/command', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: '{',
      });
      record(
        'malformed command JSON is refused without a 5xx',
        badJson.status < 500,
        `status ${badJson.status}`,
      );

      // End to end turn: the app registers the mock as a provider, runs one agent turn, and the mock's reply lands in the workspace.
      const csrf = JSON.parse(login.text).csrf;
      const command = (name, input) =>
        request(APP, '/api/command', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie, origin: APP, 'x-csrf-token': csrf },
          body: JSON.stringify({ command: name, input }),
        });
      const providerRes = await command('provider.save', {
        name: 'Verify Mock',
        baseUrl: MOCK + '/v1',
        models: ['fixture'],
        apiKey: MOCK_TOKEN,
      });
      const providerId = providerRes.status === 200 ? JSON.parse(providerRes.text).result?.id : null;
      record('provider.save registers the mock provider', !!providerId, `status ${providerRes.status} ${providerRes.text.slice(0, 200)}`);
      let replied = false;
      let lastDetail = 'no turn started';
      if (providerId) {
        const agentRes = await command('agent.create', { name: 'Verify Agent', provider: providerId, model: 'fixture' });
        const agentId = agentRes.status === 200 ? JSON.parse(agentRes.text).result?.id : null;
        const sent = agentId
          ? await command('message.send', { agentId, text: 'hello from verify', clientMessageId: 'verify-turn-1' })
          : null;
        lastDetail = sent ? `send status ${sent.status}` : 'agent not created';
        if (sent && sent.status === 200) {
          const deadline = Date.now() + 20000;
          while (Date.now() < deadline && !replied) {
            const snap = await command('workspace.snapshot', {});
            replied = snap.text.includes('mock reply: hello from verify');
            if (!replied) await new Promise((resolve) => setTimeout(resolve, 500));
          }
          lastDetail = replied ? 'reply found' : 'no reply within 20 s';
        }
      }
      record('an agent turn through the mock provider returns the mock reply', replied, lastDetail);
    }

    // Mock contract checks: the provider target must behave like the real API shape.
    const noKey = await request(MOCK, '/v1/models');
    record(
      'mock refuses a model list without a key (401)',
      noKey.status === 401,
      `status ${noKey.status}`,
    );
    const auth = { authorization: `Bearer ${MOCK_TOKEN}`, 'content-type': 'application/json' };
    const models = await request(MOCK, '/v1/models', { headers: auth });
    record(
      'mock lists models with a key',
      models.status === 200 && JSON.parse(models.text).data.length >= 2,
      `status ${models.status}`,
    );
    const chat = await request(MOCK, '/v1/chat/completions', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ model: 'mock-chat', messages: [{ role: 'user', content: 'hello' }] }),
    });
    record(
      'mock chat completion has the choices shape',
      chat.status === 200 && JSON.parse(chat.text).choices?.[0]?.message?.role === 'assistant',
      `status ${chat.status}`,
    );
    const limited = await request(MOCK, '/v1/chat/completions', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ model: 'error-429', messages: [{ role: 'user', content: 'x' }] }),
    });
    record(
      'mock rate limit returns 429 with Retry-After',
      limited.status === 429 && limited.headers.get('retry-after') === '2',
      `status ${limited.status}`,
    );
    const broken = await request(MOCK, '/v1/chat/completions', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ model: 'error-500', messages: [] }),
    });
    record('mock upstream failure returns 500', broken.status === 500, `status ${broken.status}`);
    const malformed = await request(MOCK, '/v1/chat/completions', {
      method: 'POST',
      headers: auth,
      body: '{',
    });
    record(
      'mock refuses malformed JSON (400)',
      malformed.status === 400,
      `status ${malformed.status}`,
    );
    const hookSink = await request(MOCK, '/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"event":"ping"}',
    });
    record(
      'mock webhook sink accepts a payload (202)',
      hookSink.status === 202,
      `status ${hookSink.status}`,
    );
    const token = await request(MOCK, '/oauth/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'code=wrong',
    });
    record('mock OAuth refuses a bad code (400)', token.status === 400, `status ${token.status}`);

    // Browser checks need a Chromium binary. Without one they are blocked, not passed.
    let browserPath = null;
    try {
      const { chromium } = await import('@playwright/test');
      browserPath = chromium.executablePath();
    } catch {
      browserPath = null;
    }
    if (browserPath && existsSync(browserPath)) {
      blocked(
        'browser flows',
        'Chromium present; browser flows are not wired into this harness yet',
      );
    } else {
      blocked(
        'browser flows (headless Chromium, screenshots)',
        'no Chromium binary: npx playwright install chromium fails with "Download failure" (download host not in the allowed list)',
      );
    }
  } finally {
    stopApp();
    mock.server.close();
    const serverErrors = appLog.filter((line) =>
      /uncaught|unhandled rejection|TypeError|ReferenceError/i.test(line),
    );
    record(
      'app log has no uncaught exception',
      serverErrors.length === 0,
      serverErrors.slice(0, 3).join(' | '),
    );
    rmSync(dataDir, { recursive: true, force: true });
  }

  for (const r of results) {
    const mark = r.pass === null ? 'BLOCKED' : r.pass ? 'PASS' : 'FAIL';
    console.log(`${mark}  ${r.name}${r.detail && r.pass !== true ? '  (' + r.detail + ')' : ''}`);
  }
  const passed = results.filter((r) => r.pass === true).length;
  const failed = results.filter((r) => r.pass === false).length;
  const blockedCount = results.filter((r) => r.pass === null).length;
  console.log(`\nchecks: ${passed} passed, ${failed} failed, ${blockedCount} blocked`);
  process.exitCode = failed > 0 ? 1 : 0;
}

process.on('exit', stopApp);
process.on('SIGINT', () => {
  stopApp();
  process.exit(130);
});
main().catch((error) => {
  console.error(error);
  stopApp();
  process.exitCode = 1;
});
