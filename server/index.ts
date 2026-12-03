import { apiBoundary, CommandGateway } from './api-security';
import { publicMessage } from './public-error';
import { safePath } from './safe-path';
import './environment';
import express from 'express';
import { randomBytes } from 'node:crypto';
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
writeFileSync(safePath(dir, 'api-token'), token, { mode: 0o600 });
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  if (process.argv.includes('--production'))
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'",
    );
  if (req.path.startsWith('/api')) res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use('/api', apiBoundary(token));
const gateway = new CommandGateway(core, secrets);
app.use(express.json({ limit: '8mb' }));
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.post('/api/command', async (req, res) => {
  try {
    const out = await gateway.execute(
      req.body?.command,
      req.body?.input ?? {},
      req.body?.requestId,
    );
    res.json({ result: out ?? null });
  } catch (e: any) {
    res.status(e.name === 'ZodError' ? 400 : 422).json({
      error:
        e.name === 'ZodError'
          ? 'Invalid input. Check the highlighted values and try again.'
          : publicMessage(e),
    });
  }
});
let streams = 0;
app.get('/api/events', (req, res) => {
  if (streams >= 8) {
    res.status(429).json({ error: 'Too many event streams' });
    return;
  }
  streams++;
  core.events.setMaxListeners(12);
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
    streams--;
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
