import { randomUUID } from 'node:crypto';
// Environment assignment happens before the server's environment loader is imported.
// No POSIX shell syntax: the same fixture entrypoint works on native Windows.
Object.assign(process.env, {
  AGENTDESK_ENV_FILE: 'none',
  AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1',
  AGENTDESK_ADAPTERS_DISABLE_DETECTION: '1',
  AGENTDESK_DEMO_DELAY_MS: '120',
  AGENTDESK_DATA_DIR: '.agentdesk/e2e-' + process.pid + '-' + randomUUID(),
  PORT: '3002',
});
delete process.env.OPENROUTER_API_KEY;
await import('../server/index');
