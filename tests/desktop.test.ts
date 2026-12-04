import { iconPng } from '../desktop/icon';
import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { desktopKey, allowedNavigation, linuxAutoStart } from '../desktop/security';
it('uses a sealed system-keyring master key, migrates legacy file only after validation and refuses locked-keyring downgrade', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-desktop-'));
  const ring = {
    available: () => true,
    encrypt: (s: string) => Buffer.from('sealed:' + s),
    decrypt: (b: Buffer) => b.toString().slice(7),
  };
  try {
    writeFileSync(
      join(dir, 'secret-storage.key'),
      Buffer.concat([Buffer.from('adk1'), Buffer.alloc(32, 5)]),
    );
    const key = desktopKey(dir, ring);
    expect(key).toBe('05'.repeat(32));
    expect(existsSync(join(dir, 'secret-storage.key'))).toBe(false);
    expect(desktopKey(dir, ring)).toBe(key);
    expect(() => desktopKey(dir, { ...ring, available: () => false })).toThrow('locked');
    expect(readFileSync(join(dir, 'master-key.sealed')).toString()).not.toBe(key);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
it('falls back only for new workspaces without a system keyring and constrains navigation/auto-start', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-shell-'));
  try {
    expect(
      desktopKey(dir, {
        available: () => false,
        encrypt: () => Buffer.alloc(0),
        decrypt: () => '',
      }),
    ).toBeUndefined();
    expect(allowedNavigation('https://external.example/', 'http://127.0.0.1:3001')).toBe(false);
    expect(
      allowedNavigation(
        'http://127.0.0.1:3001/published/token/index.html',
        'http://127.0.0.1:3001',
      ),
    ).toBe(false);
    expect(allowedNavigation('http://127.0.0.1:3001/?agent=a', 'http://127.0.0.1:3001')).toBe(true);
    expect(linuxAutoStart(dir, '/opt/My App/AgentDesk', true)).toBe(true);
    expect(readFileSync(join(dir, 'autostart/agentdesk.desktop'), 'utf8')).toContain(
      'Exec="/opt/My App/AgentDesk"',
    );
    expect(linuxAutoStart(dir, '/opt/AgentDesk', false)).toBe(false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
it('keeps desktop isolated from web compilation and includes safe shell, unsigned three-platform and container health CI contracts', () => {
  expect(readFileSync('desktop/assets/icon.png')).toEqual(iconPng());
  expect(readFileSync('desktop/electron-builder.yml', 'utf8')).toContain(
    'icon: desktop/assets/icon.png',
  );
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  expect(pkg.main).toBe('desktop-runtime/main.cjs');
  expect(pkg.scripts['desktop:start']).toBe('electron .');
  const config = JSON.parse(readFileSync('tsconfig.json', 'utf8'));
  expect(config.include).not.toContain('desktop');
  const main = readFileSync('desktop/main.ts', 'utf8');
  for (const text of [
    'contextIsolation: true',
    'nodeIntegration: false',
    'sandbox: true',
    'requestSingleInstanceLock',
    'setWindowOpenHandler',
    '127.0.0.1',
  ])
    expect(main.replace(/\s+/g, ' ')).toContain(text);
  const desktop = readFileSync('.github/workflows/desktop-build.yml', 'utf8');
  for (const text of [
    'workflow_dispatch',
    'desktop-v',
    'windows-latest',
    'macos-latest',
    'ubuntu-latest',
    'xvfb-run',
    '--smoke',
    'upload-artifact',
    'desktop-ci.ts test',
  ])
    expect(desktop).toContain(text);
  expect(readFileSync('.github/workflows/docker.yml', 'utf8')).toContain('curl --retry-all-errors');
  for (const asset of ['src/assets/browser-playground.html', 'src/tokens.css', 'docs/LOCAL-RUN.md'])
    expect(readFileSync('Dockerfile', 'utf8')).toContain('/app/' + asset);
  expect(readFileSync('desktop/electron-builder.yml', 'utf8')).toContain('!**/.env*');
});

it('recovers only disk images inside the owned packaging output, never unrelated mounted disks', async () => {
  const { ownedDmgDevices } = await import('../desktop/build-recovery');
  const { resolve } = await import('node:path');
  const info = {
    images: [
      {
        'image-path': resolve('desktop-installers', 'AgentDesk.dmg'),
        'system-entities': [{ 'dev-entry': '/dev/disk2' }, { 'dev-entry': '/dev/disk2s1' }],
      },
      {
        'image-path': resolve('other', 'private.dmg'),
        'system-entities': [{ 'dev-entry': '/dev/disk3' }],
      },
    ],
  };
  expect(ownedDmgDevices(info, 'desktop-installers')).toEqual(['/dev/disk2']);
  expect(ownedDmgDevices({}, 'desktop-installers')).toEqual([]);
});
