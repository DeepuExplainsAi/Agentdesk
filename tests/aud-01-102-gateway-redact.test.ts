import { it, expect, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { redactSecretText, stopStdioChild, MCP_STDIO_SHUTDOWN_MS } from '../server/mcp-gateway';

// Spec file 01 row 102 (AUD-01-102): the MCP gateway redacts secret material from stdout and errors, and stops a
// stdio MCP child with a 2-second graceful window before a forced kill.
it('the graceful shutdown window is 2 seconds', () => {
  expect(MCP_STDIO_SHUTDOWN_MS).toBe(2000);
});

it('secret values are replaced in text; empty secrets are ignored', () => {
  expect(redactSecretText('token abc123 and xyz', ['abc123', 'xyz'])).toBe('token [redacted] and [redacted]');
  expect(redactSecretText('nothing here', ['', 'zzz'])).toBe('nothing here');
});

class FakeChild extends EventEmitter {
  signals: string[] = [];
  constructor(private readonly exitsOn: string | null) {
    super();
  }
  kill(signal: string) {
    this.signals.push(signal);
    if (signal === this.exitsOn) setTimeout(() => this.emit('exit'), 100);
    return true;
  }
}

it('a child that exits on SIGTERM is stopped gracefully, without SIGKILL', async () => {
  const child = new FakeChild('SIGTERM');
  const result = stopStdioChild(child as any);
  await vi.waitFor(() => expect(child.signals).toEqual(['SIGTERM']));
  await new Promise((r) => setTimeout(r, 150));
  expect(await result).toBe('graceful');
  expect(child.signals).toEqual(['SIGTERM']);
});

it('a child still running after 2 seconds is killed', async () => {
  vi.useFakeTimers();
  try {
    const child = new FakeChild(null);
    const result = stopStdioChild(child as any);
    await vi.advanceTimersByTimeAsync(MCP_STDIO_SHUTDOWN_MS - 1);
    expect(child.signals).toEqual(['SIGTERM']);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toBe('killed');
    expect(child.signals).toEqual(['SIGTERM', 'SIGKILL']);
  } finally {
    vi.useRealTimers();
  }
});
