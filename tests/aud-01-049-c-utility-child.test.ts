import { it, expect } from 'vitest';
import { startUtilityChild } from '../server/utility-launcher';

// Spec file 00 row 151 (AUD-01-049): a real utility child answers the ready handshake, then request-id
// operations: spawn, stdin, stdin-end, release-output and kill. Output comes back as chunk frames.
const node = process.execPath;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

it('answers the ready handshake and streams spawned output back as chunks', async () => {
  const child = await startUtilityChild();
  const out: string[] = [];
  child.onChunk((stream, data) => {
    if (stream === 'stdout') out.push(data);
  });
  try {
    const started: any = await child.request('spawn', { command: node, args: ['-e', "console.log('hello from child')"] });
    expect(typeof started.pid).toBe('number');
    await wait(800);
    expect(out.join('')).toContain('hello from child');
  } finally {
    await child.close();
  }
}, 30000);

it('passes stdin to the spawned process and ends it with stdin-end', async () => {
  const child = await startUtilityChild();
  const out: string[] = [];
  child.onChunk((_stream, data) => out.push(data));
  try {
    await child.request('spawn', {
      command: node,
      args: [
        '-e',
        "process.stdin.on('data', (d) => process.stdout.write('got:' + d)); process.stdin.on('end', () => process.stdout.write('|end'));",
      ],
    });
    await child.request('stdin', { data: 'abc' });
    await wait(400);
    await child.request('stdin-end', {});
    await wait(600);
    const text = out.join('');
    expect(text).toContain('got:abc');
    expect(text).toContain('|end');
  } finally {
    await child.close();
  }
}, 30000);

it('kills the spawned process on request', async () => {
  const child = await startUtilityChild();
  try {
    await child.request('spawn', { command: node, args: ['-e', 'setInterval(() => {}, 1000)'] });
    const killed: any = await child.request('kill', {});
    expect(killed.ok).toBe(true);
  } finally {
    await child.close();
  }
}, 30000);

it('stops forwarding output after release-output without closing the child', async () => {
  const child = await startUtilityChild();
  const out: string[] = [];
  child.onChunk((_stream, data) => out.push(data));
  try {
    await child.request('spawn', {
      command: node,
      args: ['-e', "setTimeout(() => console.log('late line'), 300); setTimeout(() => {}, 700)"],
    });
    const released: any = await child.request('release-output', {});
    expect(released.ok).toBe(true);
    await wait(900);
    expect(out.join('')).not.toContain('late line');
  } finally {
    await child.close();
  }
}, 30000);

it('rejects a spawn of a command that does not exist', async () => {
  const child = await startUtilityChild();
  try {
    await expect(child.request('spawn', { command: '/no/such/agentdesk-binary', args: [] })).rejects.toThrow();
  } finally {
    await child.close();
  }
}, 30000);
