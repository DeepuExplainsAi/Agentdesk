import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  chmodSync,
  lstatSync,
} from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { verifyManifest, type UpdateManifest } from './updates';
export type UpdateState = {
  installed?: UpdateManifest;
  previous?: UpdateManifest;
  pending?: UpdateManifest;
  launched?: number;
  rollback?: boolean;
};
export type UpdateConfig = {
  manifestUrl: string;
  publicKey: string;
  platform: string;
  current: number;
};
/** Host-configured trust only. The renderer cannot choose URLs, keys, commands, argv or version policy. */
export class UpdateManager {
  readonly statePath: string;
  busy = false;
  constructor(
    readonly dir: string,
    readonly config: UpdateConfig,
    readonly request: typeof fetch = fetch,
  ) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    this.statePath = join(dir, 'state.json');
  }
  state(): UpdateState {
    return existsSync(this.statePath) ? JSON.parse(readFileSync(this.statePath, 'utf8')) : {};
  }
  save(state: UpdateState) {
    const tmp = this.statePath + '.tmp';
    writeFileSync(tmp, JSON.stringify(state), { mode: 0o600 });
    renameSync(tmp, this.statePath);
  }
  artifact(manifest: UpdateManifest) {
    return join(
      this.dir,
      String(manifest.version) +
        '-' +
        manifest.sha256 +
        (this.config.platform.startsWith('win32')
          ? '.exe'
          : this.config.platform.startsWith('darwin')
            ? '.dmg'
            : '.AppImage'),
    );
  }
  async bounded(url: string, limit: number) {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password)
      throw Error('Update requires HTTPS');
    const response = await this.request(parsed, {
      redirect: 'error',
      signal: AbortSignal.timeout(120000),
    });
    if (!response.ok || !response.body) throw Error('Update download unavailable');
    const reader = response.body.getReader(),
      chunks: Buffer[] = [];
    let size = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.length;
        if (size > limit) throw Error('Update download size limit');
        chunks.push(Buffer.from(part.value));
      }
    } finally {
      await reader.cancel();
    }
    return Buffer.concat(chunks);
  }
  async check() {
    const m = JSON.parse(
      (await this.bounded(this.config.manifestUrl, 32000)).toString('utf8'),
    ) as UpdateManifest;
    return verifyManifest(
      m,
      this.config.publicKey,
      Math.max(this.config.current, this.state().installed?.version || 0),
      this.config.platform,
    );
  }
  validateArtifact(m: UpdateManifest) {
    verifyManifest(m, this.config.publicKey, m.version - 1, this.config.platform);
    const path = this.artifact(m);
    if (lstatSync(path).isSymbolicLink()) throw Error('Update artifact symlink refused');
    const bytes = readFileSync(path);
    if (bytes.length !== m.size || createHash('sha256').update(bytes).digest('hex') !== m.sha256)
      throw Error('Update hash/size mismatch');
    return path;
  }
  async stage() {
    if (this.busy) throw Error('Update already in progress');
    this.busy = true;
    try {
      const manifest = await this.check(),
        bytes = await this.bounded(manifest.url, manifest.size);
      if (
        bytes.length !== manifest.size ||
        createHash('sha256').update(bytes).digest('hex') !== manifest.sha256
      )
        throw Error('Update hash/size mismatch');
      const path = this.artifact(manifest),
        tmp = path + '.tmp';
      if (existsSync(path) && lstatSync(path).isSymbolicLink())
        throw Error('Update artifact symlink refused');
      writeFileSync(tmp, bytes, { mode: 0o700 });
      renameSync(tmp, path);
      chmodSync(path, 0o700);
      this.save({ ...this.state(), pending: manifest, launched: undefined, rollback: false });
      return { version: manifest.version, staged: true };
    } finally {
      this.busy = false;
    }
  }
  /** Installer launched is not installed success. Confirm only on a later packaged-app startup of that version. */
  async launch(
    rollback = false,
    launch: (command: string, argv: string[]) => Promise<void> = launchProcess,
    questionsPending: () => Promise<number> = async () => {
      throw Error('Waiting-question count unavailable; the update will not restart the app');
    },
  ) {
    if (this.busy) throw Error('Update already in progress');
    this.busy = true;
    try {
      const state = this.state(),
        manifest = rollback ? state.previous : state.pending;
      if (!manifest)
        throw Error(
          rollback ? 'No previously confirmed signed installation' : 'Stage an update first',
        );
      const path = this.validateArtifact(manifest);
      // Never restart while a question waits for an answer. An unreadable count refuses too.
      const waiting = await questionsPending();
      if (waiting > 0) throw Error('Update deferred: a question is waiting for an answer');
      await launch(
        this.config.platform.startsWith('darwin') ? '/usr/bin/open' : path,
        this.config.platform.startsWith('darwin') ? ['-W', path] : [],
      );
      this.save({ ...state, pending: manifest, launched: Date.now(), rollback });
      return {
        launched: true,
        version: manifest.version,
        installed: false,
        notice:
          'Complete the native installer. Installation is confirmed only after restarting that packaged version.',
      };
    } finally {
      this.busy = false;
    }
  }
  confirm(version: number) {
    const state = this.state();
    if (!state.launched || state.pending?.version !== version) return false;
    this.validateArtifact(state.pending);
    this.save({ installed: state.pending, previous: state.installed });
    return true;
  }
  status() {
    const state = this.state();
    return {
      configured: true,
      current: this.config.current,
      staged: state.pending?.version,
      installed: state.installed?.version,
      previous: state.previous?.version,
      launched: Boolean(state.launched),
    };
  }
}
export function launchProcess(command: string, argv: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, argv, {
      shell: false,
      detached: true,
      stdio: 'ignore',
      env: { ...process.env, NODE_OPTIONS: undefined, ELECTRON_RUN_AS_NODE: undefined },
    });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}
export function numericVersion(value: string) {
  const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(value);
  if (!parts) throw Error('Packaged version must be numeric semver');
  return Number(parts[1]) * 1000000 + Number(parts[2]) * 1000 + Number(parts[3]);
}
