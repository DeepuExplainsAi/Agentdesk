import { it, expect } from 'vitest';
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  existsSync,
  readdirSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { Secrets } from '../server/secrets';
import { Auth, passwordHash, passwordMatches } from '../server/auth';
import { sealBackup } from '../server/operations';
import { createStoppedVolume, restoreStoppedVolume } from '../server/host-volume';
const password = 'Original-volume-fixture-password-742!';
it('round-trips the stopped database, real encrypted credentials, owner password and managed files without exporting plaintext secrets', async () => {
  const outer = mkdtempSync(join(tmpdir(), 'ad-volume-')),
    source = join(outer, 'source'),
    target = join(outer, 'restored'),
    archive = join(outer, 'snapshot.encrypted');
  let store: Store | undefined = new Store(source);
  try {
    const core = new Core(store),
      secrets = new Secrets(store),
      auth = new Auth(core, 'fixture-private-api-token');
    const agent = await core.execute('agent.create', { name: 'Stopped volume fixture' });
    secrets.set('fixture-host-credential', 'fixture-host-value-never-returned');
    auth.save({
      id: 'fixture-owner',
      email: 'volume-owner@example.test',
      role: 'owner',
      agentIds: [],
      password: await passwordHash('Fixture-owner-password-742!'),
      disabled: false,
      createdAt: Date.now(),
    });
    mkdirSync(join(source, 'managed'), { mode: 0o700 });
    writeFileSync(join(source, 'managed', 'original.txt'), 'Original managed file fixture', {
      mode: 0o600,
    });
    expect(() => createStoppedVolume(source, archive, password, true)).toThrow(
      'Stop the application',
    );
    store.close();
    store = undefined;
    expect(() => createStoppedVolume(source, archive, password, false)).toThrow('confirmation');
    const result = createStoppedVolume(source, archive, password, true);
    expect(result.encrypted).toBe(true);
    expect(JSON.stringify(result)).not.toContain('fixture-host');
    expect(readFileSync(archive, 'utf8')).not.toContain('fixture-host-value-never-returned');
    expect(readFileSync(archive).includes(readFileSync(join(source, 'secret-storage.key')))).toBe(
      false,
    );
    expect(restoreStoppedVolume(archive, target, password).restored).toBe(true);
    expect(readFileSync(join(target, 'managed', 'original.txt'), 'utf8')).toBe(
      'Original managed file fixture',
    );
    store = new Store(target);
    const restored = new Core(store),
      restoredSecrets = new Secrets(store),
      restoredAuth = new Auth(restored, 'new-host-token');
    expect(restored.snapshot().agents.some((a) => a.id === agent.id)).toBe(true);
    expect(restoredSecrets.get('fixture-host-credential')).toBe(
      'fixture-host-value-never-returned',
    );
    expect(
      await passwordMatches(
        'Fixture-owner-password-742!',
        restoredAuth.user('fixture-owner')!.password,
      ),
    ).toBe(true);
    expect(() => restoreStoppedVolume(archive, target, password)).toThrow('must not already exist');
  } finally {
    store?.close();
    rmSync(outer, { recursive: true, force: true });
  }
});
it('refuses tampering, traversal, live markers, environment files and source symlinks without leaving a restore destination', () => {
  const outer = mkdtempSync(join(tmpdir(), 'ad-volume-policy-')),
    source = join(outer, 'source'),
    archive = join(outer, 'snapshot.encrypted'),
    target = join(outer, 'target');
  const store = new Store(source);
  store.close();
  try {
    writeFileSync(join(source, '.env'), 'fixture-only-not-a-real-key');
    expect(() => createStoppedVolume(source, archive, password, true)).toThrow('environment-file');
    rmSync(join(source, '.env'));
    mkdirSync(join(source, '.GIT'));
    expect(() => createStoppedVolume(source, archive, password, true)).toThrow('Unsafe');
    rmSync(join(source, '.GIT'), { recursive: true });
    if (process.platform !== 'win32') {
      writeFileSync(join(source, 'literal\\separator'), 'fixture-portable-name');
      expect(() => createStoppedVolume(source, archive, password, true)).toThrow('Unsafe');
      rmSync(join(source, 'literal\\separator'));
    }
    writeFileSync(join(source, 'agentdesk.db-wal'), 'fixture-journal');
    expect(() => createStoppedVolume(source, archive, password, true)).toThrow(
      'Stop the application',
    );
    rmSync(join(source, 'agentdesk.db-wal'));
    const outside = join(outer, 'outside');
    mkdirSync(outside);
    symlinkSync(outside, join(source, 'link'), process.platform === 'win32' ? 'junction' : 'dir');
    expect(() => createStoppedVolume(source, archive, password, true)).toThrow('links');
    rmSync(join(source, 'link'));
    expect(() =>
      createStoppedVolume(source, join(source, 'inside.encrypted'), password, true),
    ).toThrow('outside');
    createStoppedVolume(source, archive, password, true);
    const encrypted = JSON.parse(readFileSync(archive, 'utf8'));
    encrypted.data = (encrypted.data[0] === 'A' ? 'B' : 'A') + encrypted.data.slice(1);
    const tampered = join(outer, 'tampered.encrypted');
    writeFileSync(tampered, JSON.stringify(encrypted));
    expect(() => restoreStoppedVolume(tampered, target, password)).toThrow();
    expect(existsSync(target)).toBe(false);
    const malicious = sealBackup(
      JSON.stringify({
        kind: 'agentdesk-stopped-data-volume',
        version: 1,
        files: [{ path: '../escaped', kind: 'file', mode: 0o600, data: '', sha256: '' }],
      }),
      password,
    );
    writeFileSync(tampered, JSON.stringify(malicious));
    expect(() => restoreStoppedVolume(tampered, target, password)).toThrow('Unsafe');
    expect(existsSync(join(outer, 'escaped'))).toBe(false);
    expect(readdirSync(outer).some((name) => name.startsWith('.ad-volume-stage-'))).toBe(false);
    expect(() => createStoppedVolume(source, archive, password, true)).toThrow();
    expect(readFileSync(archive, 'utf8')).toContain('agentdesk-encrypted-backup');
  } finally {
    rmSync(outer, { recursive: true, force: true });
  }
});
it('the actual host CLI accepts only environment-held passwords and an explicit stopped-host confirmation', () => {
  const outer = mkdtempSync(join(tmpdir(), 'ad-volume-cli-')),
    source = join(outer, 'source'),
    archive = join(outer, 'snapshot.encrypted'),
    target = join(outer, 'target');
  const store = new Store(source);
  store.close();
  try {
    const run = (...args: string[]) =>
      spawnSync(process.execPath, ['--import', 'tsx', 'scripts/host-volume.ts', ...args], {
        encoding: 'utf8',
        env: { ...process.env, AGENTDESK_BACKUP_PASSWORD: password },
      });
    const refused = run('backup', source, archive);
    expect(refused.status).toBe(1);
    expect(existsSync(archive)).toBe(false);
    const backup = run('backup', source, archive, '--stopped');
    expect(backup.status, backup.stderr).toBe(0);
    expect(JSON.parse(backup.stdout).encrypted).toBe(true);
    expect(backup.stdout + backup.stderr).not.toContain(password);
    const restore = run('restore', archive, target);
    expect(restore.status, restore.stderr).toBe(0);
    expect(JSON.parse(restore.stdout).restored).toBe(true);
  } finally {
    rmSync(outer, { recursive: true, force: true });
  }
});
