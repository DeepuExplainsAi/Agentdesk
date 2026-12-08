// Direct child exits after finishing; a same-group worker keeps the runner pipe open.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const holder = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
  stdio: ['ignore', 'inherit', 'inherit'],
});
holder.unref();
writeFileSync(process.argv[2], JSON.stringify({ parent: process.pid, holder: holder.pid }));
if (process.argv[3] !== 'stay') process.stdout.write(JSON.stringify({ type: 'finish' }) + '\n');
else setInterval(() => {}, 1000);
