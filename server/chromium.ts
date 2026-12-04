import { childEnvironment } from './child-environment';
import { readFileSync, mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { brotliDecompressSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
export async function chromiumOptions() {
  if (process.platform !== 'linux' || process.env.AGENTDESK_PLAYWRIGHT_BROWSER === '1') {
    const { chromium } = await import('playwright-core');
    return {
      executablePath: chromium.executablePath(),
      args: process.platform === 'linux' ? ['--no-sandbox'] : [],
      headless: true,
      env: childEnvironment(),
    };
  }
  const { default: chromium } = await import('@sparticuz/chromium');
  const require = createRequire(import.meta.url);
  const dir = join(tmpdir(), 'agentdesk-chromium');
  const lib = join(dir, 'lib');
  if (process.platform === 'linux' && !existsSync(join(lib, 'libnspr4.so'))) {
    mkdirSync(dir, { recursive: true });
    const pkg = join(require.resolve('@sparticuz/chromium'), '../../bin/al2023.tar.br');
    const tar = join(dir, 'runtime.tar');
    writeFileSync(tar, brotliDecompressSync(readFileSync(pkg)));
    execFileSync('tar', ['-xf', tar, '-C', dir]);
  }
  return {
    executablePath: await chromium.executablePath(),
    args: chromium.args.filter(
      (a) =>
        !a.startsWith('--disable-web-security') &&
        !a.startsWith('--disable-site-isolation') &&
        !a.startsWith('--allow-running-insecure-content') &&
        !a.includes('IsolateOrigins'),
    ),
    headless: true,
    env: {
      ...childEnvironment(),
      LD_LIBRARY_PATH: [lib, process.env.LD_LIBRARY_PATH || ''].join(':'),
    },
  };
}

/** Retry only launch-time resource loss, never a failed product assertion. */
export async function launchAuditBrowser() {
  const { chromium } = await import('playwright-core');
  for (let attempt = 0; ; attempt++)
    try {
      return await chromium.launch(await chromiumOptions());
    } catch (error) {
      if (attempt || !/Target.*closed|crash|ENOMEM|EAGAIN|Failed to launch/i.test(String(error)))
        throw error;
      console.warn('Browser launch resource failure; retrying once with a fresh process');
      await new Promise((r) => setTimeout(r, 750));
    }
}
