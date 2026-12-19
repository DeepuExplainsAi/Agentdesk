// Fixture for the provider pool tests. One JSON request per line; the request says what to do.
import { createInterface } from 'node:readline';
import { spawn } from 'node:child_process';
import { writeFileSync, writeSync } from 'node:fs';
const lines = createInterface({ input: process.stdin });
lines.on('line', (line) => {
  const req = JSON.parse(line);
  const out = (o) => process.stdout.write(JSON.stringify(o) + '\n');
  if (req.mode === 'crash') process.exit(3);
  if (req.mode === 'stderr-flood') {
    // Synchronous writes block on a full pipe, so an undrained stderr stalls this child.
    const chunk = Buffer.alloc(64 * 1024, 120);
    for (let i = 0; i < 64; i++) writeSync(2, chunk);
    out({ type: 'delta', text: 'flooded' });
    out({ type: 'turn.end' });
    return;
  }
  if (req.mode === 'huge-line') {
    process.stdout.write('y'.repeat(3 * 1024 * 1024));
    process.stdout.write('\n');
    out({ type: 'turn.end' });
    return;
  }
  if (req.mode === 'grandchild') {
    // A child of this process that outlives a crash unless the pool clears the group.
    const sleeper = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
    writeFileSync(req.pidFile, String(sleeper.pid));
    out({ type: 'delta', text: String(process.pid) });
    out({ type: 'turn.end' });
    return;
  }
  if (req.mode === 'error-no-end') {
    // An error event, then the rest of this turn arrives late: stale output for the next request.
    out({ type: 'error', message: 'provider said no' });
    setTimeout(() => {
      out({ type: 'delta', text: 'stale' });
      out({ type: 'turn.end' });
    }, 150);
    return;
  }
  if (req.mode === 'burst') {
    // A delta and its turn end in one write: the turn end sits in the same chunk as the delta.
    process.stdout.write(JSON.stringify({ type: 'delta', text: 'first' }) + '\n' + JSON.stringify({ type: 'turn.end' }) + '\n');
    return;
  }
  if (req.mode === 'hang') {
    // Never ends the turn: only a cancel or a kill frees the pool slot.
    out({ type: 'delta', text: 'hanging' });
    return;
  }
  if (req.mode === 'error-event') {
    out({ type: 'error', message: 'provider said no' });
    out({ type: 'turn.end' });
    return;
  }
  out({ type: 'delta', text: String(process.pid) });
  out({ type: 'turn.end' });
});
