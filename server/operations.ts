import { randomBytes, scryptSync, createCipheriv, createDecipheriv } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';
import { Core } from './core';
import { Store } from './db';
import { safePath } from './safe-path';
import { workspaceBackup, restoreWorkspace } from './backup';
import { PublicError } from './public-error';
export function sealBackup(data: string, password: string) {
  if (password.length < 16)
    throw new PublicError('Backup password must have at least 16 characters');
  const salt = randomBytes(16),
    iv = randomBytes(12),
    key = scryptSync(password, salt, 32),
    c = createCipheriv('aes-256-gcm', key, iv);
  return {
    format: 'agentdesk-encrypted-backup',
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    data: Buffer.concat([c.update(data, 'utf8'), c.final()]).toString('base64'),
    ...{ tag: c.getAuthTag().toString('base64') },
  };
}
export function openBackup(row: any, password: string) {
  if (row.format !== 'agentdesk-encrypted-backup') return row;
  const c = createDecipheriv(
    'aes-256-gcm',
    scryptSync(password, Buffer.from(row.salt, 'base64'), 32),
    Buffer.from(row.iv, 'base64'),
  );
  c.setAuthTag(Buffer.from(row.tag, 'base64'));
  return JSON.parse(
    Buffer.concat([c.update(Buffer.from(row.data, 'base64')), c.final()]).toString(),
  );
}
export class Operations {
  timer: ReturnType<typeof setInterval>;
  constructor(readonly core: Core) {
    core.handlers.set('operations.status', () => this.status());
    core.handlers.set('operations.integrity', () => ({
      ok: (core.store.db.prepare('PRAGMA integrity_check').get() as any).integrity_check === 'ok',
    }));
    core.handlers.set('operations.schedule', (input) => {
      if (input.encrypted && !(process.env.AGENTDESK_BACKUP_PASSWORD?.length! >= 16))
        throw new PublicError(
          'Set a private AGENTDESK_BACKUP_PASSWORD of at least 16 characters on the host',
        );
      return core.store.put('operations', {
        id: 'backup',
        ...input,
        nextAt: Date.now() + this.period(input.interval),
      });
    });
    core.handlers.set('operations.backup', () => this.backup());
    core.handlers.set('operations.dryrun', ({ name }) => this.dryrun(name));
    this.timer = setInterval(() => {
      try {
        this.tick();
      } catch {
        core.store.put('operations', {
          ...this.config(),
          lastError: 'Scheduled backup failed; check protected host configuration',
        });
      }
    }, 60000);
    this.timer.unref();
  }
  config() {
    return (
      this.core.store.get<any>('operations', 'backup') || {
        id: 'backup',
        interval: 'off',
        retention: 7,
        encrypted: false,
        nextAt: 0,
      }
    );
  }
  period(interval: string) {
    return (interval === 'weekly' ? 7 : 1) * 86400000;
  }
  tick(now = Date.now()) {
    const c = this.config();
    if (c.interval !== 'off' && c.nextAt <= now) this.backup(now);
  }
  backup(now = Date.now()) {
    const c = this.config(),
      dir = safePath(this.core.store.dir, 'backups');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    let data: any = workspaceBackup(this.core);
    if (c.encrypted)
      data = sealBackup(JSON.stringify(data), process.env.AGENTDESK_BACKUP_PASSWORD || '');
    const name = `backup-${now}.json`;
    writeFileSync(safePath(this.core.store.dir, dir, name), JSON.stringify(data), {
      mode: 0o600,
      flag: 'wx',
    });
    const files = readdirSync(dir)
      .filter((n) => /^backup-[0-9]+\.json$/.test(n))
      .sort((a, b) => Number(b.slice(7, -5)) - Number(a.slice(7, -5)));
    for (const n of files.slice(c.retention)) rmSync(safePath(this.core.store.dir, dir, n));
    this.core.store.put('operations', {
      ...c,
      nextAt: now + this.period(c.interval),
      lastAt: now,
      lastError: '',
    });
    return { name, encrypted: c.encrypted };
  }
  dryrun(name: string) {
    if (!/^backup-[0-9]+\.json$/.test(name)) throw new PublicError('Invalid backup name');
    const path = safePath(this.core.store.dir, 'backups', name);
    if (lstatSync(path).size > 64000000) throw new PublicError('Backup size limit');
    const data = openBackup(
      JSON.parse(readFileSync(path, 'utf8')),
      process.env.AGENTDESK_BACKUP_PASSWORD || '',
    );
    const dir = mkdtempSync(join(tmpdir(), 'adk-dryrun-')),
      store = new Store(dir);
    try {
      restoreWorkspace(new Core(store), data);
      return {
        valid: true,
        notice: 'Validated in a fresh temporary workspace; live data unchanged',
      };
    } finally {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    }
  }
  status() {
    const s = this.core.snapshot();
    let diskBytes = 0;
    const walk = (dir: string) => {
      for (const n of readdirSync(dir)) {
        const p = join(dir, n),
          st = lstatSync(p);
        if (st.isSymbolicLink()) continue;
        if (st.isDirectory()) walk(p);
        else diskBytes += st.size;
      }
    };
    walk(this.core.store.dir);
    return {
      queueDepth: s.deliveries.filter((d) => d.status === 'queued').length,
      active: s.deliveries.filter((d) => d.status === 'running').length,
      providerErrors: s.deliveries.filter((d) => d.status === 'error').length,
      diskBytes,
      backup: this.config(),
      files: readdirSync(safePath(this.core.store.dir)).includes('backups')
        ? readdirSync(safePath(this.core.store.dir, 'backups')).filter((n) =>
            /^backup-\d+\.json$/.test(n),
          )
        : [],
    };
  }
  close() {
    clearInterval(this.timer);
  }
}
