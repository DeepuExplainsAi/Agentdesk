// Direct child exits after finishing. Modes: finish (same-group holder), stay (keeps running),
// alone (no holder), both (same-group holder plus a detached holder that inherits stdout).
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const mode = process.argv[3] || 'finish';
const pids = { parent: process.pid };
const hold = { stdio: ['ignore', 'inherit', 'inherit'] };
if (mode !== 'alone') {
  const holder = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], hold);
  holder.unref();
  pids.holder = holder.pid;
}
if (mode === 'both') {
  const detached = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
    ...hold,
    detached: true,
  });
  detached.unref();
  pids.detached = detached.pid;
}
writeFileSync(process.argv[2], JSON.stringify(pids));
if (mode === 'stay') setInterval(() => {}, 1000);
else process.stdout.write(JSON.stringify({ type: 'finish' }) + '\n');
