import { defineConfig } from '@playwright/test';
import { chromiumOptions } from './server/chromium';
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  retries: 1, // Retry a fresh worker once after a transient browser/resource loss; failures remain reported.
  workers: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3002',
    extraHTTPHeaders: { Origin: 'http://127.0.0.1:3002' },
    viewport: { width: 1440, height: 900 },
    launchOptions: await chromiumOptions(),
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `AGENTDESK_ENV_FILE=none AGENTDESK_ALLOW_LOCAL_PROVIDERS=1 AGENTDESK_DEMO_DELAY_MS=120 PORT=3002 AGENTDESK_DATA_DIR=.agentdesk/e2e-${process.pid} npm run start`,
    url: 'http://127.0.0.1:3002/api/session',
    reuseExistingServer: false,
    timeout: 30000,
  },
});
