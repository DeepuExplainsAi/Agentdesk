import { spawnSync } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import { ownedDmgDevices } from '../desktop/build-recovery';
const command = process.argv[2];
if (!['test', 'desktop:package'].includes(command)) throw Error('Unsupported CI command');
const run = () =>
  spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', command], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 8 * 1024 * 1024,
  });
const output = (r: ReturnType<typeof run>) => {
  process.stdout.write(r.stdout || '');
  process.stderr.write(r.stderr || '');
};
let r = run();
output(r);
if (
  r.status !== 0 &&
  command === 'desktop:package' &&
  process.platform === 'darwin' &&
  /Unable to detach device cleanly[\s\S]*Resource busy/.test((r.stdout || '') + (r.stderr || ''))
) {
  console.log(
    '::warning::Transient owned disk-image detach failure; recovering only build-owned images and retrying packaging once.',
  );
  try {
    const plist = spawnSync('hdiutil', ['info', '-plist'], { encoding: 'utf8' });
    const json = spawnSync('plutil', ['-convert', 'json', '-o', '-', '-'], {
      input: plist.stdout,
      encoding: 'utf8',
    });
    for (const device of ownedDmgDevices(JSON.parse(json.stdout), 'desktop-installers'))
      spawnSync('hdiutil', ['detach', '-force', device], { stdio: 'inherit' });
  } catch {
    /* A bounded clean retry still reports the real final exit. */
  }
  await wait(5000);
  r = run();
  output(r);
}
if (r.status !== 0) {
  const tail = ((r.stderr || '') + '\n' + (r.stdout || ''))
    .slice(-10000)
    .replaceAll('%', '%25')
    .replaceAll('\r', '%0D')
    .replaceAll('\n', '%0A');
  console.log('::error::' + tail);
}
process.exit(r.status ?? 1);
