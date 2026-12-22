import { it, expect } from 'vitest';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { ChildProtocol, type ChildFrame } from '../server/child-protocol';

// Spec file 00 row 151 (AUD-01-049): a real utility child speaks the request-id protocol: ready handshake, spawn a
// command without a shell, stream its output as chunks, report exit, and answer each request by id.
function startHost() {
  const child = spawn(process.execPath, [resolve('server/child-host.mjs')], { stdio: ['pipe', 'pipe', 'pipe'] });
  const frames: ChildFrame[] = [];
  const waiters: Array<() => void> = [];
  createInterface({ input: child.stdout }).on('line', (line) => {
    frames.push(JSON.parse(line));
    waiters.splice(0).forEach((w) => w());
  });
  const until = (pred: () => boolean) =>
    new Promise<void>((resolveWait, reject) => {
      const timer = setTimeout(() => reject(new Error('timed out waiting for the child')), 5000);
      const check = () => {
        if (pred()) {
          clearTimeout(timer);
          resolveWait();
        } else waiters.push(check);
      };
      check();
    });
  return { child, frames, until, send: (req: object) => child.stdin.write(JSON.stringify(req) + '\n') };
}

it('the child sends its ready frame first and answers a spawn request by id', async () => {
  const host = startHost();
  const protocol = new ChildProtocol();
  try {
    await host.until(() => host.frames.some((f) => f.type === 'ready'));
    host.frames.forEach((f) => protocol.receive(f));
    const { id, frame } = protocol.request('spawn', { command: process.execPath, args: ['-e', "console.log('hello')"] });
    host.send(frame);
    await host.until(() => host.frames.some((f) => f.type === 'response' && f.id === id));
    const exit = host.until(() => host.frames.some((f) => f.type === 'exit'));
    await exit;
    const stdout = host.frames
      .filter((f): f is Extract<ChildFrame, { type: 'chunk' }> => f.type === 'chunk' && f.stream === 'stdout')
      .map((f) => f.data)
      .join('');
    expect(stdout).toContain('hello');
    expect(host.frames.find((f) => f.type === 'exit')).toEqual({ type: 'exit', code: 0, signal: null });
  } finally {
    host.child.kill();
  }
});

it('a second spawn while one child runs is refused, and an unknown operation is ignored', async () => {
  const host = startHost();
  try {
    await host.until(() => host.frames.some((f) => f.type === 'ready'));
    host.send({ op: 'spawn', id: 'long', payload: { command: process.execPath, args: ['-e', 'setInterval(()=>{},1000)'] } });
    await host.until(() => host.frames.some((f) => f.type === 'response' && f.id === 'long'));
    host.send({ op: 'spawn', id: 'second', payload: { command: process.execPath, args: ['-e', ''] } });
    await host.until(() => host.frames.some((f) => f.type === 'response' && f.id === 'second'));
    const second = host.frames.find((f) => f.type === 'response' && f.id === 'second') as any;
    expect(second.payload.error).toMatch(/already running/);
    host.send({ op: 'nope', id: 'x', payload: {} });
    host.send({ op: 'kill', id: 'k', payload: {} });
    await host.until(() => host.frames.some((f) => f.type === 'exit'));
  } finally {
    host.child.kill();
  }
});
