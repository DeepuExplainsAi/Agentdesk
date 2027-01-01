import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import {
  attachDownloads,
  handleDownload,
  safeDownloadName,
  type DownloadLike,
} from '../server/download-handler';
import { DownloadPolicy } from '../server/download-policy';

// Spec file 01, section 20: completed downloads within the caps are kept; an over-size download is
// aborted and its temporary data unlinked.
let dir: string;
let dest: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-dl-'));
  dest = join(dir, 'Agents', 'agent-1', 'downloads');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function fakeDownload(name: string, content: string) {
  const temp = join(dir, 'tmp-' + name);
  writeFileSync(temp, content);
  const calls = { cancelled: 0, saved: [] as string[] };
  const download: DownloadLike = {
    suggestedFilename: () => name,
    path: async () => temp,
    saveAs: async (target: string) => {
      calls.saved.push(target);
      writeFileSync(target, readFileSync(temp));
    },
    cancel: async () => {
      calls.cancelled++;
    },
  };
  return { download, calls, temp };
}

it('keeps a completed download under the agent folder and releases the slot', async () => {
  const policy = new DownloadPolicy();
  const { download, calls } = fakeDownload('report.pdf', 'hello');
  await handleDownload(download, { policy, destination: dest, newId: () => 'd1' });
  expect(readFileSync(join(dest, 'report.pdf'), 'utf8')).toBe('hello');
  expect(calls.cancelled).toBe(0);
  expect(policy.active()).toBe(0);
});

it('aborts an over-size download and unlinks its temporary file', async () => {
  const policy = new DownloadPolicy(4, 10, 300000);
  const traces: string[] = [];
  const { download, temp } = fakeDownload('big.bin', 'x'.repeat(11));
  await handleDownload(download, {
    policy,
    destination: dest,
    newId: () => 'big',
    trace: (e) => traces.push(e),
  });
  expect(existsSync(temp)).toBe(false);
  expect(existsSync(join(dest, 'big.bin'))).toBe(false);
  expect(traces).toContain('browser.download-aborted');
  expect(policy.active()).toBe(0);
});

it('cancels the fifth concurrent download and keeps the four in progress', async () => {
  const policy = new DownloadPolicy();
  for (const id of ['1', '2', '3', '4']) policy.begin(id);
  const traces: string[] = [];
  const { download, calls } = fakeDownload('late.txt', 'late');
  await handleDownload(download, {
    policy,
    destination: dest,
    newId: () => 'fifth',
    trace: (e) => traces.push(e),
  });
  expect(calls.cancelled).toBe(1);
  expect(traces).toContain('browser.download-refused');
  expect(policy.active()).toBe(4);
});

it('attaches to a page-like emitter and handles download events', async () => {
  const policy = new DownloadPolicy();
  const page = new EventEmitter();
  attachDownloads(page as any, { policy, destination: dest, newId: () => 'ev' });
  const { download } = fakeDownload('event.txt', 'evt');
  page.emit('download', download);
  await new Promise((r) => setTimeout(r, 20));
  expect(readFileSync(join(dest, 'event.txt'), 'utf8')).toBe('evt');
});

it('never keeps a second file on a name clash', async () => {
  const policy = new DownloadPolicy();
  for (const content of ['first', 'second']) {
    const { download } = fakeDownload('same.txt', content);
    await handleDownload(download, { policy, destination: dest, newId: () => content });
  }
  expect(readdirSync(dest).sort()).toEqual(['1-same.txt', 'same.txt']);
});

it('reduces suggested names to a safe leaf', () => {
  expect(safeDownloadName('../../etc/passwd')).toBe('passwd');
  expect(safeDownloadName('C:\\Users\\x\\a.txt')).toBe('a.txt');
  expect(safeDownloadName('.hidden')).toBe('hidden');
  expect(safeDownloadName('')).toBe('download');
  expect(safeDownloadName('a\u0000b.txt')).toBe('a_b.txt');
  expect(safeDownloadName('x'.repeat(300)).length).toBe(200);
});
