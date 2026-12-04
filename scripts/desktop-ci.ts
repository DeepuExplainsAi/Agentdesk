import { spawnSync } from 'node:child_process';
const command = process.argv[2];
if (!['test', 'desktop:package'].includes(command)) throw Error('Unsupported CI command');
const r = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', command], {
  encoding: 'utf8',
  shell: process.platform === 'win32',
  maxBuffer: 8 * 1024 * 1024,
});
process.stdout.write(r.stdout || '');
process.stderr.write(r.stderr || '');
if (r.status !== 0) {
  const tail = ((r.stderr || '') + '\n' + (r.stdout || ''))
    .slice(-10000)
    .replaceAll('%', '%25')
    .replaceAll('\r', '%0D')
    .replaceAll('\n', '%0A');
  console.log('::error::' + tail);
}
process.exit(r.status ?? 1);
