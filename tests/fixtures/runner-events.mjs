import { createInterface } from 'node:readline';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const emit = (event) => process.stdout.write(JSON.stringify(event) + '\n');
for await (const line of createInterface({ input: process.stdin })) {
  const { prompt } = JSON.parse(line);
  if (prompt === 'tools') {
    emit({ type: 'tool', name: 'shared', callId: 'first', status: 'running' });
    emit({ type: 'tool', name: 'shared', callId: 'second', status: 'requested' });
    // This legacy name intentionally collides with the first invocation ID.
    emit({ type: 'tool', name: 'first', status: 'running' });
    emit({ type: 'tool', name: 'shared', callId: 'second', status: 'error' });
    emit({ type: 'tool', name: 'first', status: 'error' });
    emit({ type: 'tool', name: 'shared', callId: 'first', status: 'done' });
    emit({ type: 'tool', name: 'unmatched', callId: 'terminal-only', status: 'done' });
    emit({ type: 'tool', name: 'unfinished', callId: 'unfinished', status: 'running' });
  }
  emit({ type: 'delta', text: 'Fixture response' });
  if (process.argv[2]) {
    const dir = process.argv[2];
    writeFileSync(join(dir, prompt + '-started'), 'started');
    if (prompt === 'crash') process.exit(7);
    while (!existsSync(join(dir, prompt + '-finish'))) await new Promise((r) => setTimeout(r, 10));
  }
  emit({ type: 'finish' });
}
