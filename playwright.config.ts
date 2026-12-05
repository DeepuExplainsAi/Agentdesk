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
    command: 'node --import tsx scripts/e2e-server.ts --production',
    url: 'http://127.0.0.1:3002/api/session',
    reuseExistingServer: false,
    timeout: 30000,
  },
});
