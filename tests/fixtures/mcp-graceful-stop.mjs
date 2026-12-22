// Test fixture: never answers, and on SIGTERM records the signal in the file named by argv[2], then exits.
import { writeFileSync } from 'node:fs';
const marker = process.argv[2];
process.on('SIGTERM', () => {
  writeFileSync(marker, 'SIGTERM');
  process.exit(0);
});
setInterval(() => {}, 1000);
