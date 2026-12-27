import { libraryRecentWindowMs, unfiledFolder } from '../shared/library';
import { createHash, randomBytes } from 'node:crypto';
import { readdirSync, lstatSync, readFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { join, isAbsolute, relative, extname } from 'node:path';
import { spawn } from 'node:child_process';
import { uid, type Core } from './core';
import { PublicError } from './public-error';
import { safePath } from './safe-path';
import { assertSpawnAllowed, safeMode, trackProcess } from './safe-mode';
import { childEnvironment } from './child-environment';
import { currentActor, agentAccessLevel } from './request-context';
import { parseCsv } from './customers';
import { customProviderFetch, resolvePublicUrl } from './network-policy';
import type { Secrets } from './secrets';
import { inspectCommand } from './runner';
const digest = (v: string) => createHash('sha256').update(v).digest('hex');
const csvCell = (s: string) =>
  '"' + (/^[=+@\-\t\r]/.test(s) ? "'" + s : s).replaceAll('"', '""') + '"';
const owner = () => {
  const a = currentActor();
  if (a && a.role !== 'owner') throw new PublicError('Owner role required');
};
const who = () => currentActor()?.id || 'host-owner';
export function validateSitePath(path: string) {
  if (
    !/^[a-zA-Z0-9_./-]{1,180}$/.test(path) ||
    path.startsWith('/') ||
    path.split('/').some((p) => !p || p === '.' || p === '..') ||
    !/\.(html|css|txt|json|png|jpg|jpeg|gif|webp|svg)$/i.test(path)
  )
    throw new PublicError('Invalid static file path or type');
  return path;
}
const SITE_TOTAL_BYTES = 10_000_000;
const SITE_MAX_FILES = 20;
const SITE_MAX_ACTIVE = 10;
const SITE_TTL_MS = 30 * 86_400_000;

export function registerWebFeatures(core: Core, secrets: Secrets) {
  const s = core.store;
  core.handlers.set('agent.clearHistory', async ({ id }) => {
    owner();
    core.require('agents', id);
    if (
      core
        .snapshot()
        .deliveries.some((d) => d.agentId === id && ['running', 'queued'].includes(d.status))
    )
      throw new PublicError('Stop pending work before clearing history');
    const threads = core
      .snapshot()
      .threads.filter((t) => t.agentId === id)
      .map((t) => t.id);
    const messages = core
      .snapshot()
      .messages.filter((m) => m.conversationId === id || threads.includes(m.conversationId));
    for (const m of messages) if (!m.deletedAt) await core.execute('message.delete', { id: m.id });
    return { tombstoned: messages.length };
  });
  core.handlers.set('help.read', ({ topic }) =>
    topic === 'diagnostics'
      ? {
          text: JSON.stringify(
            {
              agents: core.snapshot().agents.length,
              deliveries: core.snapshot().deliveries.length,
              safeMode: safeMode(),
              version: 'local',
            },
            null,
            2,
          ),
        }
      : topic === 'credits'
        ? {
            text: 'Only delivery-reported token and cost estimates are recorded. No payment, balance, rewards or hosted billing service is connected.',
          }
        : {
            text: readFileSync(
              join(process.cwd(), topic === 'guide' ? 'docs/LOCAL-RUN.md' : 'PROGRESS.md'),
              'utf8',
            ).slice(0, 40000),
          },
  );

  const event = (action: string, id: string) => {
    s.put('featureAudit', { id: uid('event'), actor: who(), action, target: id, at: Date.now() });
    for (const old of s.all<any>('featureAudit').slice(0, -1000)) s.remove('featureAudit', old.id);
  };
  for (const old of s.all<any>('terminalJobs'))
    if (old.status === 'running') s.put('terminalJobs', { ...old, status: 'stopped' });
  const access = (table: any, agentId?: string, write = false) => {
    const actor = currentActor();
    if (!agentId) {
      if (actor && actor.role !== 'owner' && (actor.role !== 'admin' || actor.agentAccess))
        throw new PublicError('Agent context required');
      return;
    }
    core.require('agents', agentId);
    const level = agentAccessLevel(actor, agentId);
    if (level === 'none' || (write && level === 'view'))
      throw new PublicError('Agent access denied');
    if (!table.grants.some((g: any) => g.agentId === agentId && (!write || g.write)))
      throw new PublicError('Table permission denied');
  };
  core.handlers.set('table.list', ({ agentId }) =>
    s.all<any>('tables').filter((t) => {
      try {
        access(t, agentId);
        return true;
      } catch {
        return false;
      }
    }),
  );
  core.handlers.set('table.save', (input) => {
    const a = currentActor();
    if (a && !['owner', 'admin'].includes(a.role))
      throw new PublicError('Administrator role required');
    if (new Set(input.columns).size !== input.columns.length)
      throw new PublicError('Column names must be unique');
    input.grants.forEach((g: any) => core.require('agents', g.agentId));
    const old = input.id ? core.require<any>('tables', input.id) : undefined;
    if (!old && s.all<any>('tables').length >= 64)
      throw new PublicError('Up to 64 shared tables can exist');
    if (old?.rows.length && JSON.stringify(old.columns) !== JSON.stringify(input.columns))
      throw new PublicError('Clear rows before changing columns');
    return s.put('tables', {
      ...input,
      id: input.id || uid('table'),
      rows: old?.rows || [],
      updatedAt: Date.now(),
    });
  });
  const rows = (input: any) => {
    const t = core.require<any>('tables', input.id);
    access(t, input.agentId, true);
    if (
      input.rows.some((r: any) => r.length !== t.columns.length) ||
      JSON.stringify(input.rows).length > 1000000
    )
      throw new PublicError('Row dimensions or size invalid');
    return s.put('tables', { ...t, rows: input.rows, updatedAt: Date.now() });
  };
  core.handlers.set('table.rows', rows);
  core.handlers.set('table.csv', (input) => {
    const t = core.require<any>('tables', input.id);
    access(t, input.agentId, input.csv !== undefined);
    if (input.csv === undefined)
      return { csv: [t.columns, ...t.rows].map((r) => r.map(csvCell).join(',')).join('\r\n') };
    const parsed = parseCsv(input.csv);
    if (
      JSON.stringify(parsed.shift()) !== JSON.stringify(t.columns) ||
      parsed.length > 1000 ||
      parsed.some((r) => r.some((c) => c.length > 4000))
    )
      throw new PublicError('CSV header or limits invalid');
    return rows({ ...input, rows: parsed });
  });
  core.handlers.set('table.delete', ({ id }) => {
    const a = currentActor();
    if (a && !['owner', 'admin'].includes(a.role))
      throw new PublicError('Administrator role required');
    s.remove('tables', id);
    return { ok: true };
  });
  core.handlers.set('library.list', ({ agentId, recent, folder }) =>
    core
      .snapshot()
      .messages.filter((m) => {
        const a = currentActor();
        if (!a || a.role === 'owner' || (a.role === 'admin' && !a.agentAccess)) return true;
        const visible = (id: string) => agentAccessLevel(a, id) !== 'none';
        const snap = core.snapshot();
        return (
          visible(m.conversationId) ||
          snap.threads.some((t) => t.id === m.conversationId && visible(t.agentId)) ||
          snap.channels.some((c) => c.id === m.conversationId && c.agentIds.every(visible))
        );
      })
      .filter((m) => !m.deletedAt && (!agentId || m.agentId === agentId))
      .flatMap((m) =>
        (m.attachments || []).map((f, index) => {
          const assignment = s.get<{ folder: string; updatedAt?: number }>(
            'fileFolders',
            m.id + '-' + index,
          );
          return {
            messageId: m.id,
            index,
            name: f.name,
            size: f.size,
            agentId: m.agentId,
            createdAt: m.createdAt,
            updatedAt: assignment?.updatedAt || m.createdAt,
            kind: /^data:([^;,]+)[;,]/.exec(f.content)?.[1] || 'application/octet-stream',
            source: m.role,
            folder: assignment?.folder || '',
            url: `/api/files/${m.id}/${index}`,
          };
        }),
      )
      .filter(
        (f) =>
          (!recent || Date.now() - f.createdAt < libraryRecentWindowMs) &&
          (!folder || (folder === unfiledFolder ? !f.folder : f.folder === folder)),
      )
      .sort((a, b) => b.createdAt - a.createdAt),
  );
  core.handlers.set('library.folder', ({ messageId, index, folder }) => {
    if (!core.getMessage(messageId).attachments?.[index]) throw new PublicError('File not found');
    return s.put('fileFolders', { id: messageId + '-' + index, folder, updatedAt: Date.now() });
  });
  const inventory = () => {
    const files: { path: string; bytes: number; modified: number; cleanup: boolean }[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (files.length > 10000) throw new PublicError('Storage inventory limit reached');
        const path = join(dir, entry.name),
          st = lstatSync(path);
        if (st.isSymbolicLink()) continue;
        if (st.isDirectory()) walk(path);
        else if (st.isFile()) {
          const rel = relative(s.dir, path).split('\\').join('/');
          files.push({
            path: rel,
            bytes: st.size,
            modified: st.mtimeMs,
            cleanup:
              rel.startsWith('trash/') ||
              (rel.startsWith('Agents/') &&
                rel.endsWith('.partial') &&
                Date.now() - st.mtimeMs > 86400000),
          });
        }
      }
    };
    walk(s.dir);
    return files;
  };
  core.handlers.set('storage.inspect', () => {
    owner();
    const files = inventory(),
      candidates = files.filter((f) => f.cleanup);
    const confirmation = randomBytes(24).toString('hex');
    s.put('cleanupPlans', {
      id: who(),
      confirmation,
      digest: digest(JSON.stringify(candidates)),
      expiresAt: Date.now() + 300000,
    });
    return {
      areas: files.reduce<Record<string, number>>(
        (areas, f) => {
          const area = f.path.startsWith('Agents/')
            ? 'agents'
            : f.path.startsWith('cache/')
              ? 'cache'
              : f.path.startsWith('files/')
                ? 'files'
                : 'other';
          areas[area] += f.bytes;
          return areas;
        },
        { agents: 0, cache: 0, files: 0, other: 0 },
      ),
      agents: core.snapshot().agents.map((a) => ({
        id: a.id,
        name: a.name,
        bytes: files
          .filter((f) => f.path.startsWith('Agents/' + a.id + '/'))
          .reduce((n, f) => n + f.bytes, 0),
      })),
      conversations: Object.values(
        core
          .snapshot()
          .messages.reduce<Record<string, { id: string; name: string; bytes: number }>>(
            (rows, message) => {
              const id = message.conversationId;
              const row = (rows[id] ||= { id, name: id, bytes: 0 });
              row.bytes += Buffer.byteLength(JSON.stringify(message));
              return rows;
            },
            Object.create(null),
          ),
      )
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 10),
      bytes: files.reduce((n, f) => n + f.bytes, 0),
      files: files.length,
      candidates,
      confirmation,
    };
  });
  core.handlers.set('storage.cleanup', ({ confirmation }) => {
    owner();
    const plan = s.get<any>('cleanupPlans', who()),
      files = inventory().filter((f) => f.cleanup);
    if (
      !plan ||
      plan.confirmation !== confirmation ||
      plan.expiresAt < Date.now() ||
      plan.digest !== digest(JSON.stringify(files))
    )
      throw new PublicError('Cleanup plan changed or expired; inspect again');
    for (const f of files) unlinkSync(safePath(s.dir, f.path));
    s.remove('cleanupPlans', who());
    event('storage.cleanup', String(files.length));
    return { deleted: files.length, bytes: files.reduce((n, f) => n + f.bytes, 0) };
  });
  core.handlers.set('site.list', () => {
    owner();
    return {
      sites: s.all('sites'),
      audit: s
        .all<any>('featureAudit')
        .filter((e) => e.action.startsWith('site.'))
        .slice(-100),
    };
  });
  core.handlers.set('site.publish', (input) => {
    owner();
    core.require('agents', input.agentId);
    // 0.96.7 delta: 10 MB total and 10 MB per file, 20 files, 10 active sites, 30-day expiration.
    const sizes = input.files.map((f: any) =>
      f.encoding === 'base64' ? Buffer.from(f.content, 'base64').length : Buffer.byteLength(f.content),
    );
    if (sizes.reduce((n: number, b: number) => n + b, 0) > SITE_TOTAL_BYTES)
      throw new PublicError('Site limit is 10MB');
    if (sizes.some((b: number) => b > SITE_TOTAL_BYTES)) throw new PublicError('File limit is 10MB');
    if (input.files.length > SITE_MAX_FILES) throw new PublicError('Sites hold at most 20 files');
    if (!input.id) {
      const now = Date.now();
      const active = s.all<any>('sites').filter((r) => r.enabled && r.expiresAt && r.expiresAt > now);
      if (active.length >= SITE_MAX_ACTIVE)
        throw new PublicError('At most 10 active sites; disable or remove one first');
    }
    const paths = input.files.map((f: any) => validateSitePath(f.path));
    if (!paths.includes('index.html') || new Set(paths).size !== paths.length)
      throw new PublicError('Unique paths and index.html required');
    const old = input.id ? core.require<any>('sites', input.id) : undefined;
    const row = s.put('sites', {
      ...input,
      id: input.id || uid('site'),
      token: old?.token || randomBytes(24).toString('hex'),
      enabled: true,
      updatedAt: Date.now(),
      expiresAt: Date.now() + SITE_TTL_MS,
    });
    event('site.publish', row.id);
    return row;
  });
  core.handlers.set('site.toggle', ({ id, enabled }) => {
    owner();
    const row = s.put('sites', { ...core.require<any>('sites', id), enabled });
    event('site.toggle', id);
    return row;
  });
  core.handlers.set('site.delete', ({ id }) => {
    owner();
    s.remove('sites', id);
    event('site.delete', id);
    return { ok: true };
  });
  const catalogPath = join(process.cwd(), 'config/connections.json');
  const catalog = () => {
    const data = readFileSync(catalogPath);
    if (
      digest(data.toString()) !==
      readFileSync(catalogPath.replace('.json', '.sha256'), 'utf8').trim()
    )
      throw new PublicError('Connection catalog hash mismatch');
    return JSON.parse(data.toString());
  };
  core.handlers.set('connection.list', () => {
    owner();
    const connections = s.all<any>('connections');
    return {
      catalog: catalog().map((c: any) => ({
        ...c,
        state:
          c.state === 'unavailable'
            ? 'unavailable'
            : connections.some((v) => v.kind === c.kind && v.lastSuccess)
              ? 'connected'
              : 'needs credentials',
      })),
      connections,
    };
  });
  core.handlers.set('connection.save', async (input) => {
    owner();
    for (const id of input.agentIds) core.require('agents', id);
    if (input.kind === 'http') {
      const u = new URL(input.endpoint);
      if (u.username || u.password || u.hash || u.search)
        throw new PublicError('Use endpoint without credentials, query or fragment');
      if (!(
        process.env.AGENTDESK_ALLOW_LOCAL_PROVIDERS === '1' &&
        ['localhost', '127.0.0.1'].includes(u.hostname)
      ))
        await resolvePublicUrl(input.endpoint);
    } else if (
      !isAbsolute(input.command) ||
      input.command.includes('\0') ||
      input.args.some((a: string) => a.includes('\0'))
    )
      throw new PublicError('Absolute executable and literal argv required');
    const id = input.id || uid('connection');
    if (input.credential !== undefined) secrets.set('connection-' + id, input.credential);
    const { credential, ...record } = input;
    event('connection.save', id);
    return s.put('connections', {
      ...record,
      id,
      hasCredential: !!secrets.get('connection-' + id),
    });
  });
  core.handlers.set('connection.delete', ({ id }) => {
    owner();
    s.remove('connections', id);
    secrets.remove('connection-' + id);
    event('connection.delete', id);
    return { ok: true };
  });
  core.handlers.set('connection.invoke', async ({ id, agentId, input }) => {
    if (s.get<any>('settings', 'preferences')?.experimentalConnections === false)
      throw new PublicError('Custom connection execution is off in Experimental settings');
    const c = core.require<any>('connections', id),
      actor = currentActor();
    if (actor && !['owner', 'admin'].includes(actor.role) && !actor.agentIds.includes(agentId))
      throw new PublicError('Agent access denied');
    if (!c.enabled || !c.agentIds.includes(agentId))
      throw new PublicError('Connection grant required');
    let text: string;
    if (c.kind === 'http') {
      if (safeMode()) throw new PublicError('Safe mode disables custom connection execution');
      const r = await customProviderFetch(c.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(secrets.get('connection-' + id)
            ? { Authorization: 'Bearer ' + secrets.get('connection-' + id) }
            : {}),
        },
        body: JSON.stringify({ input, agentId }),
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) throw new PublicError('Connection refused request');
      const reader = r.body?.getReader();
      let data = '';
      try {
        while (reader) {
          const v = await reader.read();
          if (v.done) break;
          data += Buffer.from(v.value).toString();
          if (Buffer.byteLength(data) > 64000) throw new PublicError('Connection output limit');
        }
      } finally {
        await reader?.cancel();
      }
      text = data;
    } else {
      text = await inspectCommand(
        {
          id: c.id,
          name: c.name,
          command: c.command,
          args: c.args,
          models: ['custom'],
          enabled: true,
          versionArgs: [],
          modelsArgs: [],
        },
        [],
        {
          CUSTOM_CONNECTION_INPUT: input,
          ...(secrets.get('connection-' + id)
            ? { CUSTOM_CONNECTION_TOKEN: secrets.get('connection-' + id)! }
            : {}),
        },
      );
    }
    s.put('connections', { ...c, lastSuccess: Date.now() });
    event('connection.invoke', id);
    return { text };
  });
  const jobs = new Map<string, () => void>();
  const terminalEnabled = () => process.env.AGENTDESK_TERMINAL === '1' && !safeMode();
  core.handlers.set('terminal.status', ({ agentId }) => {
    owner();
    if (agentId) core.require('agents', agentId);
    return {
      enabled: terminalEnabled(),
      mode: process.env.AGENTDESK_TERMINAL_MODE === 'free' ? 'free' : 'allowlist',
      allowlist: JSON.parse(process.env.AGENTDESK_TERMINAL_ALLOWLIST || '[]'),
      jobs: s
        .all<any>('terminalJobs')
        .filter((job) => !agentId || job.agentId === agentId)
        .slice(-20),
      audit: s
        .all<any>('featureAudit')
        .filter((e) => e.action.startsWith('terminal.'))
        .slice(-100),
      notice:
        'Trusted owner processes, not OS isolation. Dedicated workspace cwd; no shell strings.',
    };
  });
  core.handlers.set('terminal.kill', ({ id }) => {
    owner();
    jobs.get(id)?.();
    event('terminal.kill', id);
    return { ok: true };
  });
  core.handlers.set('terminal.run', ({ command, args, agentId }) => {
    owner();
    if (agentId) core.require('agents', agentId);
    assertSpawnAllowed();
    if (!terminalEnabled()) throw new PublicError('Terminal is OFF; host must opt in');
    if (jobs.size >= 2) throw new PublicError('Two terminal jobs already running');
    if (
      !isAbsolute(command) ||
      command.includes('\0') ||
      args.some((a: string) => a.includes('\0'))
    )
      throw new PublicError('Absolute executable and literal argv required');
    const allow = JSON.parse(process.env.AGENTDESK_TERMINAL_ALLOWLIST || '[]');
    if (
      process.env.AGENTDESK_TERMINAL_MODE !== 'free' &&
      !allow.some(
        (a: any) => a.command === command && JSON.stringify(a.args) === JSON.stringify(args),
      )
    )
      throw new PublicError('Command is not allow-listed');
    const id = uid('terminal'),
      cwd = safePath(s.dir, 'terminal-workspace');
    mkdirSync(cwd, { recursive: true, mode: 0o700 });
    const child = spawn(command, args, {
      cwd,
      shell: false,
      env: childEnvironment(),
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '',
      ended = false;
    const save = (status: string) =>
      s.put('terminalJobs', { id, agentId, command, args, output, status, at: Date.now() });
    const stop = () => {
      try {
        if (child.pid && process.platform !== 'win32') process.kill(-child.pid, 'SIGKILL');
        else child.kill('SIGKILL');
      } catch {}
    };
    const finish = (status: string) => {
      if (ended) return;
      ended = true;
      stop();
      clearTimeout(timer);
      untrack();
      jobs.delete(id);
      save(status);
      core.changed();
    };
    const untrack = trackProcess(() => finish('stopped'));
    const timer = setTimeout(() => finish('timed-out'), 30000);
    jobs.set(id, () => finish('stopped'));
    const data = (b: Buffer) => {
      output += b.toString();
      if (Buffer.byteLength(output) > 64000) {
        output = Buffer.from(output).subarray(0, 64000).toString();
        finish('output-limit');
      } else {
        save('running');
        core.changed();
      }
    };
    child.stdout.on('data', data);
    child.stderr.on('data', data);
    child.on('error', () => finish('error'));
    child.on('close', (code) => finish(code === 0 ? 'complete' : 'error'));
    save('running');
    event('terminal.run', id);
    for (const old of s.all<any>('terminalJobs').slice(0, -100))
      if (!jobs.has(old.id)) s.remove('terminalJobs', old.id);
    return { id };
  });
  return {
    site(token: string, path: string) {
      const row = s
        .all<any>('sites')
        .find((r) => r.token === token && r.enabled && r.expiresAt && r.expiresAt > Date.now());
      if (!row) throw new PublicError('Site unavailable');
      const file = row.files.find((f: any) => f.path === validateSitePath(path || 'index.html'));
      if (!file) throw new PublicError('File unavailable');
      return {
        content: file.encoding === 'base64' ? Buffer.from(file.content, 'base64') : file.content,
        type: extname(file.path),
      };
    },
  };
}
