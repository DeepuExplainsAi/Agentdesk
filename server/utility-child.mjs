// Utility child for the process launcher (spec file 00 row 151, AUD-01-049). Plain ESM so it runs under node.
// Speaks the frames in server/child-protocol.ts: sends ready on boot, answers request ids, streams output as chunks.
import { spawn } from 'node:child_process';

let proc = null;
let forwarding = true;
const send = (frame) => process.send?.(frame);

send({ type: 'ready' });

process.on('message', (message) => {
  const { op, id, payload } = message ?? {};
  let answered = false;
  const reply = (body) => {
    if (answered) return;
    answered = true;
    send({ type: 'response', id, payload: body });
  };
  const needProcess = () => {
    if (proc) return false;
    reply({ ok: false, error: 'No process has been spawned' });
    return true;
  };

  if (op === 'spawn') {
    if (proc) return reply({ ok: false, error: 'A process has already been spawned' });
    const command = String(payload?.command ?? '');
    const args = Array.isArray(payload?.args) ? payload.args.map(String) : [];
    if (!command) return reply({ ok: false, error: 'Command is required' });
    try {
      // The coordinator's environment is not inherited: only the environment it passes (AUD-01-049).
      const env = payload?.env && typeof payload.env === 'object' ? payload.env : process.env;
      const cwd = typeof payload?.cwd === 'string' && payload.cwd ? payload.cwd : undefined;
      proc = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, env, cwd });
    } catch (error) {
      return reply({ ok: false, error: error instanceof Error ? error.message : 'Spawn failed' });
    }
    proc.stdout.on('data', (data) => {
      if (forwarding) send({ type: 'chunk', stream: 'stdout', data: data.toString('utf8') });
    });
    proc.stderr.on('data', (data) => {
      if (forwarding) send({ type: 'chunk', stream: 'stderr', data: data.toString('utf8') });
    });
    proc.stdin.on('error', () => undefined);
    proc.once('spawn', () => reply({ ok: true, pid: proc.pid }));
    proc.once('close', (code, signal) => send({ type: 'exit', code, signal }));
    proc.once('error', (error) => {
      proc = null;
      reply({ ok: false, error: error.message });
    });
    return;
  }
  if (op === 'stdin') {
    if (needProcess()) return;
    proc.stdin.write(String(payload?.data ?? ''));
    return reply({ ok: true });
  }
  if (op === 'stdin-end') {
    if (needProcess()) return;
    proc.stdin.end();
    return reply({ ok: true });
  }
  if (op === 'release-output') {
    // Output stops being forwarded; the pipes stay open and are drained, and the child handle is kept.
    forwarding = false;
    return reply({ ok: true });
  }
  if (op === 'kill') {
    if (needProcess()) return;
    proc.kill();
    return reply({ ok: true });
  }
  reply({ ok: false, error: 'Unknown child operation' });
});

process.on('disconnect', () => {
  proc?.kill();
  process.exit(0);
});
