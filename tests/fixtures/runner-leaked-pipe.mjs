import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const descendant = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
  detached: true,
  stdio: ['ignore', process.stdout, process.stderr],
});
descendant.unref();
writeFileSync(process.argv[2], String(descendant.pid));
process.stdout.write(JSON.stringify({ type: 'finish' }) + '\n');
