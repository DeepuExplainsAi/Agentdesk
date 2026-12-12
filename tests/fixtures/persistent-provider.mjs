// Fixture: a long-lived provider. One JSON request per line; each turn reports its pid as a delta
// and ends with a turn.end line. A request with crash:true exits mid-turn (restart path).
import { createInterface } from 'node:readline';
const lines = createInterface({ input: process.stdin });
lines.on('line', (line) => {
  const request = JSON.parse(line);
  if (request.crash) process.exit(3);
  if (request.emitError) {
    process.stdout.write(JSON.stringify({ type: 'error', message: request.emitError }) + '\n');
    return;
  }
  process.stdout.write(JSON.stringify({ type: 'delta', text: String(process.pid) }) + '\n');
  process.stdout.write(JSON.stringify({ type: 'turn.end' }) + '\n');
});
