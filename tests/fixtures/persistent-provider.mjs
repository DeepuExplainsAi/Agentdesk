// Fixture: a long-lived provider. One JSON request per line; each turn ends with a turn.end line.
// A request with crash:true exits mid-turn, which is how the pool's restart path is exercised.
import { createInterface } from 'node:readline';
const lines = createInterface({ input: process.stdin });
lines.on('line', (line) => {
  const request = JSON.parse(line);
  if (request.crash) process.exit(3);
  process.stdout.write(JSON.stringify({ type: 'result', pid: process.pid, text: request.prompt }) + '\n');
  process.stdout.write(JSON.stringify({ type: 'turn.end' }) + '\n');
});
