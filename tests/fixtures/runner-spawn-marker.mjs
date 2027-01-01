import { writeFileSync } from 'node:fs';
// Records that the CLI was launched, then finishes the turn.
writeFileSync(process.argv[2], 'spawned');
process.stdout.write(JSON.stringify({ type: 'finish' }) + '\n');
