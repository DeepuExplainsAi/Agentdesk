import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startLocalPipe, pipeId, pipePath, type LocalPipe } from '../server/local-pipe';
import { requestConnectorPipe, CONNECTOR_REPLY_MAX_BYTES } from '../server/connector-pipe-client';

// Spec file 03 row 085 (AUD-03-085-C): the connector pipe client sends one newline-delimited JSON request to a connector
// pipe and reads one reply under a caller-supplied deadline. Tested against an owner-only local pipe; the live vendor
// applications are not available in the sandbox, so only the transport is proven here.
let dir: string;
let pipe: LocalPipe | undefined;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-connector-pipe-'));
});
afterEach(async () => {
  await pipe?.close();
  pipe = undefined;
  rmSync(dir, { recursive: true, force: true });
});

it('sends one request and returns the reply from the pipe', async () => {
  const path = pipePath(dir, pipeId());
  pipe = await startLocalPipe({ path, handle: (request: any) => ({ ok: true, echo: request.op }) });
  await expect(requestConnectorPipe(path, { op: 'status' }, 2000)).resolves.toEqual({ ok: true, echo: 'status' });
});

it('rejects when the pipe does not reply within the deadline', async () => {
  const path = pipePath(dir, pipeId());
  pipe = await startLocalPipe({ path, handle: () => new Promise(() => undefined) });
  await expect(requestConnectorPipe(path, { op: 'slow' }, 300)).rejects.toThrow('did not reply');
});

it('rejects when no pipe is listening at the path', async () => {
  await expect(requestConnectorPipe(pipePath(dir, pipeId()), { op: 'x' }, 500)).rejects.toThrow();
});

it('caps the reply at 64 KiB', async () => {
  expect(CONNECTOR_REPLY_MAX_BYTES).toBe(65536);
  const path = pipePath(dir, pipeId());
  pipe = await startLocalPipe({ path, handle: () => ({ ok: true, blob: 'x'.repeat(CONNECTOR_REPLY_MAX_BYTES + 10) }) });
  await expect(requestConnectorPipe(path, { op: 'big' }, 2000)).rejects.toThrow('too large');
});
