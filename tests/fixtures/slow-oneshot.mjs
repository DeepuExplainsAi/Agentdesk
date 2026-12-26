// A one-shot provider that writes a marker and then never finishes until it is stopped.
import { writeFileSync } from 'node:fs';
writeFileSync(process.argv[2], 'started');
setInterval(() => {}, 1000);
