import { createHash, randomUUID } from 'node:crypto';
import {
  closeSync,
  existsSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { sealBackup, openBackup } from './operations';

const MAX_BYTES = 64 * 1024 * 1024;
const MAX_FILE = 16 * 1024 * 1024;
const MAX_ARCHIVE = 128 * 1024 * 1024;
const MAX_ENTRIES = 10000;
type Entry = {
  path: string;
  kind: 'file' | 'directory';
  mode: number;
  data?: string;
  sha256?: string;
};
const hash = (data: Buffer) => createHash('sha256').update(data).digest('hex');
function passwordCheck(password: string) {
  if (password.length < 16 || password.length > 1024)
    throw Error('Use a private backup password of 16–1024 characters');
}
function pathCheck(path: string) {
  if (
    !path ||
    path.length > 512 ||
    path.split('/').length > 17 ||
    isAbsolute(path) ||
    /[\\:\u0000-\u001f]/.test(path) ||
    path
      .split('/')
      .some(
        (part) =>
          !part ||
          part === '.' ||
          part === '..' ||
          part.toLowerCase() === '.git' ||
          /^\.env(?:\.|$)/i.test(part),
      )
  )
    throw Error('Unsafe or environment-file archive path');
}
function stopped(root: string) {
  for (const suffix of ['-wal', '-shm', '-journal'])
    if (existsSync(join(root, 'agentdesk.db' + suffix)))
      throw Error(
        'Stop the application cleanly before taking a volume backup; live SQLite journal markers remain',
      );
}
function inside(root: string, path: string) {
  const rel = relative(root, path);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}
function verifyDatabase(bytes: Buffer) {
  const scratch = mkdtempSync(join(tmpdir(), 'ad-volume-integrity-'));
  let db: DatabaseSync | undefined;
  try {
    const path = join(scratch, 'agentdesk.db');
    writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' });
    db = new DatabaseSync(path, { readOnly: true });
    db.prepare('SELECT collection, id, data FROM documents LIMIT 0').all();
    db.prepare('SELECT id FROM messages LIMIT 0').all();
    const checks = db.prepare('PRAGMA integrity_check').all();
    if (checks.length !== 1 || checks[0].integrity_check !== 'ok')
      throw Error('Volume database integrity check failed');
  } finally {
    db?.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}
/** Offline operator utility, never an HTTP/tool command. Stop the real host first.
 * Refusal checks are fail-closed aids, not an OS snapshot/freeze or hostile-host isolation.
 */
export function createStoppedVolume(
  rootPath: string,
  outputPath: string,
  password: string,
  confirmedStopped: boolean,
) {
  passwordCheck(password);
  if (!confirmedStopped) throw Error('Explicit stopped-host confirmation is required');
  if (!lstatSync(rootPath).isDirectory() || lstatSync(rootPath).isSymbolicLink())
    throw Error('Use a real application data directory');
  const root = realpathSync(rootPath),
    output = join(realpathSync(dirname(resolve(outputPath))), basename(outputPath));
  if (inside(root, output)) throw Error('Write the encrypted backup outside the source volume');
  stopped(root);
  const files: Entry[] = [];
  const states: { path: string; size: number; mtimeMs: number; ctimeMs: number; ino: number }[] =
    [];
  const names = new Set<string>();
  let bytes = 0;
  const walk = (directory: string, depth = 0) => {
    if (depth > 16) throw Error('Volume nesting limit exceeded');
    for (const name of readdirSync(directory).sort()) {
      // Validate the literal entry before normalizing Windows separators. On
      // other hosts a backslash may be a filename character, not a directory.
      pathCheck(name);
      const absolute = join(directory, name),
        path = relative(root, absolute).split('\\').join('/');
      pathCheck(path);
      if (names.has(path.toLowerCase())) throw Error('Case-ambiguous archive paths');
      names.add(path.toLowerCase());
      if (files.length >= MAX_ENTRIES) throw Error('Volume entry limit exceeded');
      const before = lstatSync(absolute);
      if (
        before.isSymbolicLink() ||
        (!before.isDirectory() && !before.isFile()) ||
        (before.isFile() && before.nlink !== 1)
      )
        throw Error('Volume links and special files cannot be archived');
      states.push({
        path: absolute,
        size: before.size,
        mtimeMs: before.mtimeMs,
        ctimeMs: before.ctimeMs,
        ino: before.ino,
      });
      if (before.isDirectory()) {
        files.push({ path, kind: 'directory', mode: 0o700 });
        walk(absolute, depth + 1);
      } else {
        bytes += before.size;
        if (before.size > MAX_FILE || bytes > MAX_BYTES)
          throw Error('Volume size limit exceeded: 16 MiB per file, 64 MiB total');
        const data = readFileSync(absolute);
        if (data.length !== before.size) throw Error('Volume changed while reading');
        files.push({
          path,
          kind: 'file',
          mode: before.mode & 0o100 ? 0o700 : 0o600,
          data: data.toString('base64'),
          sha256: hash(data),
        });
      }
    }
  };
  const rootState = lstatSync(root);
  states.push({
    path: root,
    size: rootState.size,
    mtimeMs: rootState.mtimeMs,
    ctimeMs: rootState.ctimeMs,
    ino: rootState.ino,
  });
  walk(root);
  for (const before of states) {
    const after = lstatSync(before.path);
    if (
      after.isSymbolicLink() ||
      after.size !== before.size ||
      after.mtimeMs !== before.mtimeMs ||
      after.ctimeMs !== before.ctimeMs ||
      after.ino !== before.ino
    )
      throw Error('Volume changed during backup; keep the host stopped');
  }
  stopped(root);
  const database = files.find((file) => file.path === 'agentdesk.db' && file.kind === 'file');
  if (!database?.data) throw Error('A checkpointed application database is required');
  verifyDatabase(Buffer.from(database.data, 'base64'));
  const archive = JSON.stringify(
    sealBackup(
      JSON.stringify({ kind: 'agentdesk-stopped-data-volume', version: 1, files }),
      password,
    ),
  );
  if (Buffer.byteLength(archive) > MAX_ARCHIVE)
    throw Error('Encrypted archive size limit exceeded');
  let fd: number | undefined;
  try {
    fd = openSync(output, 'wx', 0o600);
    writeFileSync(fd, archive);
    fsyncSync(fd);
  } catch (error) {
    if (fd !== undefined) {
      closeSync(fd);
      fd = undefined;
      rmSync(output, { force: true });
    }
    throw error;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
  return { files: files.filter((file) => file.kind === 'file').length, bytes, encrypted: true };
}
export function restoreStoppedVolume(archivePath: string, targetPath: string, password: string) {
  passwordCheck(password);
  const target = resolve(targetPath),
    archiveFile = lstatSync(archivePath);
  if (!archiveFile.isFile() || archiveFile.isSymbolicLink() || archiveFile.size > MAX_ARCHIVE)
    throw Error('Invalid or oversized encrypted archive');
  if (existsSync(target)) throw Error('Restore destination must not already exist');
  const envelope = JSON.parse(readFileSync(archivePath, 'utf8'));
  if (envelope.format !== 'agentdesk-encrypted-backup')
    throw Error('Only authenticated encrypted volume backups are accepted');
  const payload = openBackup(envelope, password);
  if (
    payload.kind !== 'agentdesk-stopped-data-volume' ||
    payload.version !== 1 ||
    !Array.isArray(payload.files) ||
    payload.files.length > MAX_ENTRIES
  )
    throw Error('Unsupported volume archive');
  const entries: { entry: Entry; data?: Buffer }[] = [],
    names = new Set<string>();
  let bytes = 0;
  for (const entry of payload.files) {
    if (!entry || typeof entry.path !== 'string') throw Error('Invalid archive entry');
    pathCheck(entry.path);
    if (names.has(entry.path.toLowerCase())) throw Error('Duplicate archive paths');
    names.add(entry.path.toLowerCase());
    if (entry.kind === 'directory') {
      if (entry.mode !== 0o700 || entry.data !== undefined || entry.sha256 !== undefined)
        throw Error('Invalid directory entry');
      entries.push({ entry });
    } else if (entry.kind === 'file') {
      if (
        ![0o600, 0o700].includes(entry.mode) ||
        typeof entry.data !== 'string' ||
        entry.data.length > Math.ceil(MAX_FILE / 3) * 4 ||
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(entry.data)
      )
        throw Error('Invalid file entry');
      const data = Buffer.from(entry.data, 'base64');
      bytes += data.length;
      if (data.length > MAX_FILE || bytes > MAX_BYTES || hash(data) !== entry.sha256)
        throw Error('Volume size or file checksum mismatch');
      entries.push({ entry, data });
    } else throw Error('Invalid archive entry kind');
  }
  const database = entries.find(
    ({ entry }) => entry.path === 'agentdesk.db' && entry.kind === 'file',
  );
  if (!database?.data) throw Error('Application database is missing');
  verifyDatabase(database.data);
  const staging = join(dirname(target), '.ad-volume-stage-' + randomUUID());
  mkdirSync(staging, { mode: 0o700 });
  try {
    for (const { entry, data } of entries) {
      const destination = resolve(staging, ...entry.path.split('/'));
      if (!inside(staging, destination)) throw Error('Archive path escaped staging');
      if (entry.kind === 'directory') mkdirSync(destination, { recursive: true, mode: 0o700 });
      else {
        mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
        writeFileSync(destination, data!, { mode: entry.mode, flag: 'wx' });
      }
    }
    stopped(staging);
    if (existsSync(target)) throw Error('Restore destination appeared during staging');
    renameSync(staging, target);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  return {
    files: entries.filter(({ entry }) => entry.kind === 'file').length,
    bytes,
    restored: true,
  };
}
