// Logs each launch as "<own pid> <parent pid>". The parent is the turn's group leader.
import { appendFileSync } from 'node:fs';
appendFileSync(process.argv[2], `${process.pid} ${process.ppid}\n`);
process.stdout.write(JSON.stringify({ type: 'finish' }) + '\n');
