// Replies with a value from its environment, so a test can prove the saved env reached the child.
import { createInterface } from 'node:readline';
const lines = createInterface({ input: process.stdin });
lines.on('line', () => {
  process.stdout.write(JSON.stringify({ type: 'delta', text: process.env.AGENTDESK_FIXTURE_VALUE || '' }) + '\n');
  process.stdout.write(JSON.stringify({ type: 'turn.end' }) + '\n');
});
