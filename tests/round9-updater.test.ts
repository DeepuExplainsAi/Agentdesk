import { it, expect } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { UpdateManager, numericVersion } from '../desktop/update-manager';
import { unsignedManifest, type UpdateManifest } from '../desktop/updates';
it('installs signed fixture releases and reinstalls a previously confirmed release, never equating staged or spawned with installed', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-installed-update-'));
  try {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519'),
      installed = join(dir, 'installed-app-version');
    const platform = process.platform + '-' + process.arch;
    const payload = (version: number) =>
      Buffer.from(
        `require('fs').writeFileSync(${JSON.stringify(installed)},${JSON.stringify(String(version))})`,
      );
    const manifest = (version: number): UpdateManifest => {
      const bytes = payload(version),
        row = {
          version,
          platform,
          url: 'https://updates.example.org/' + version,
          size: bytes.length,
          sha256: createHash('sha256').update(bytes).digest('hex'),
        };
      return {
        ...row,
        signature: sign(null, Buffer.from(unsignedManifest(row)), privateKey).toString('base64'),
      };
    };
    let advertised = 2;
    const request = async (url: any) =>
      String(url).endsWith('/manifest')
        ? Response.json(manifest(advertised))
        : new Response(payload(Number(String(url).split('/').at(-1))));
    const config = {
      manifestUrl: 'https://updates.example.org/manifest',
      publicKey: publicKey.export({ format: 'pem', type: 'spki' }).toString(),
      current: 1,
      platform,
    };
    let updater = new UpdateManager(dir, config, request as typeof fetch);
    await updater.stage();
    expect(updater.status().staged).toBe(2);
    expect(updater.status().installed).toBeUndefined();
    // No question waits in this fixture; the restart guard has its own tests.
    const noQuestions = async () => 0;
    const launchFixture = async (command: string, argv: string[]) => {
      const artifact = command === '/usr/bin/open' ? argv.at(-1)! : command;
      execFileSync(process.execPath, [artifact], { shell: false });
    };
    await updater.launch(false, launchFixture, noQuestions);
    expect(readFileSync(installed, 'utf8')).toBe('2');
    expect(updater.status().installed).toBeUndefined();
    expect(updater.confirm(1)).toBe(false);
    expect(updater.confirm(2)).toBe(true);
    updater = new UpdateManager(dir, { ...config, current: 2 }, request as typeof fetch);
    advertised = 3;
    await updater.stage();
    await updater.launch(false, launchFixture, noQuestions);
    expect(readFileSync(installed, 'utf8')).toBe('3');
    expect(updater.confirm(3)).toBe(true);
    await updater.launch(true, launchFixture, noQuestions);
    expect(readFileSync(installed, 'utf8')).toBe('2');
    expect(updater.confirm(2)).toBe(true);
    expect(updater.status().previous).toBe(3);
    const previous = updater.state().previous!;
    writeFileSync(updater.artifact(previous), 'tampered');
    await expect(updater.launch(true, launchFixture)).rejects.toThrow('hash');
    advertised = 2;
    await expect(updater.check()).rejects.toThrow('policy');
    expect(numericVersion('1.2.3')).toBe(1002003);
    expect(() => numericVersion('1.2.preview')).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
