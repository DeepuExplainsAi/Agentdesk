import './environment';
import express from 'express';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { Core } from './core';
import { Store } from './db';
import { Runtime } from './runtime';
import { Secrets } from './secrets';
import { registerProviders } from './providers';
import { Routines } from './routines';
import { registerKnowledge } from './knowledge';
import { BrowserService } from './browser';
import { Workflows } from './workflows';
import { registerSettings } from './settings';
const dir = resolve(process.env.AGENTDESK_DATA_DIR || '.agentdesk');
export const core = new Core(new Store(dir));
const runtime = new Runtime(core);
const secrets = new Secrets(core.store);
registerProviders(core, secrets, runtime);
const routines = new Routines(core);
registerKnowledge(core, secrets);
const browser = new BrowserService(core);
const workflows = new Workflows(core, runtime);
registerSettings(core);
const app = express();
const token = randomBytes(32).toString('hex');
writeFileSync(join(dir, 'api-token'), token, { mode: 0o600 });
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  if (req.path.startsWith('/api')) res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use('/api', (req, res, next) => {
  const host = req.get('host') || '';
  if (
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
    !/^\d+-[a-zA-Z0-9-]+\.e2b\.app$/.test(host)
  ) {
    res.status(403).json({ error: 'Host not allowed' });
    return;
  }
  const origin = req.get('origin');
  if (origin) {
    try {
      if (new URL(origin).host !== host) throw new Error();
    } catch {
      res.status(403).json({ error: 'Origin not allowed' });
      return;
    }
  }
  if (req.get('sec-fetch-site') === 'cross-site') {
    res.status(403).json({ error: 'Cross-site requests refused' });
    return;
  }
  if (req.method === 'GET' && req.path === '/session') {
    res.cookie('agentdesk_session', token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: req.get('x-forwarded-proto') === 'https',
      path: '/api',
    });
    res.json({ mode: 'local-owner' });
    return;
  }
  const provided =
    req.get('authorization')?.replace(/^Bearer /, '') ||
    req
      .get('cookie')
      ?.split('; ')
      .find((c) => c.startsWith('agentdesk_session='))
      ?.split('=')[1] ||
    '';
  if (
    provided.length !== token.length ||
    !timingSafeEqual(Buffer.from(provided), Buffer.from(token))
  ) {
    res.status(401).json({ error: 'Local owner session required' });
    return;
  }
  next();
});
app.use(express.json({ limit: '8mb' }));
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.post('/api/command', async (req, res) => {
  try {
    const out = await core.execute(req.body?.command, req.body?.input ?? {});
    res.json({ result: out ?? null });
  } catch (e: any) {
    res.status(e.name === 'ZodError' ? 400 : 422).json({
      error:
        e.name === 'ZodError'
          ? 'Invalid input: ' +
            e.issues.map((v: any) => `${v.path.join('.')}: ${v.message}`).join('; ')
          : e.message,
    });
  }
});
app.get('/api/events', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    Connection: 'keep-alive',
    'Cache-Control': 'no-cache',
    'X-Accel-Buffering': 'no',
  });
  res.write('event: ready\ndata: {}\n\n');
  const changed = () => res.write('event: change\ndata: {}\n\n');
  core.events.on('change', changed);
  const timer = setInterval(() => res.write(': heartbeat\n\n'), 20000);
  req.on('close', () => {
    clearInterval(timer);
    core.events.off('change', changed);
  });
});
if (process.argv.includes('--production')) {
  app.use(express.static(resolve('dist')));
  app.get('/{*path}', (_req, res) => res.sendFile(resolve('dist/index.html')));
}
app.use((err: any, _req: any, res: any, _next: any) => {
  res
    .status(err.status || 500)
    .json({ error: err.status === 413 ? 'Request too large' : 'Request could not be processed' });
});
const server = app.listen(Number(process.env.PORT || 3001), '0.0.0.0', () =>
  console.log('AgentDesk API ready on port ' + (process.env.PORT || 3001)),
);
let closing = false;
const shutdown = async () => {
  if (closing) return;
  closing = true;
  workflows.close();
  routines.close();
  runtime.close();
  server.close();
  server.closeAllConnections();
  await browser.close();
  await new Promise((r) => setTimeout(r, 100));
  core.store.close();
  process.exit();
};
process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
