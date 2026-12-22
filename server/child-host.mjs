// Spec file 00 row 151 (AUD-01-049): utility child host. Speaks the request-id protocol in server/child-protocol.ts
// over stdio lines: one ready frame, then one process at a time. Commands run without a shell.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

const send = (frame) => process.stdout.write(JSON.stringify(frame) + '\n');
let current;

send({ type: 'ready' });

createInterface({ input: process.stdin }).on('line', (line) => {
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const { op, id, payload = {} } = req;
  if (op === 'spawn') {
    if (current) return send({ type: 'response', id, payload: { error: 'a process is already running' } });
    if (typeof payload.command !== 'string' || !payload.command || !Array.isArray(payload.args ?? []))
      return send({ type: 'response', id, payload: { error: 'bad spawn request' } });
    const child = spawn(payload.command, (payload.args ?? []).map(String), {
      cwd: typeof payload.cwd === 'string' ? payload.cwd : undefined,
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    current = child;
    child.stdout.on('data', (d) => send({ type: 'chunk', stream: 'stdout', data: d.toString('utf8') }));
    child.stderr.on('data', (d) => send({ type: 'chunk', stream: 'stderr', data: d.toString('utf8') }));
    child.stdin.on('error', () => {});
    child.on('error', () => send({ type: 'response', id, payload: { error: 'process could not start' } }));
    child.on('close', (code, signal) => {
      if (current === child) current = undefined;
      send({ type: 'exit', code, signal });
    });
    return send({ type: 'response', id, payload: { pid: child.pid } });
  }
  if (op === 'stdin' && current) {
    current.stdin.write(String(payload.data ?? ''));
    return send({ type: 'response', id, payload: { ok: true } });
  }
  if (op === 'stdin-end' && current) {
    current.stdin.end();
    return send({ type: 'response', id, payload: { ok: true } });
  }
  if (op === 'release-output') return send({ type: 'response', id, payload: { ok: true } });
  if (op === 'kill') {
    if (current) current.kill('SIGTERM');
    return send({ type: 'response', id, payload: { ok: true } });
  }
  // Unknown operations are ignored: the coordinator never sends them.
});
