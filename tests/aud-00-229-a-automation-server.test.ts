import { it, expect, afterEach } from 'vitest';
import { request } from 'node:http';
import { startAutomationServer } from '../server/automation-server';

// Spec file 00 row 229 (AUD-00-229): an authenticated local server lets scripts and subagents invoke workspace tools.
// The spec gives no auth scheme; the chosen one is a bearer token on loopback, compared in constant time.
let close: (() => Promise<void>) | undefined;
afterEach(async () => {
  await close?.();
  close = undefined;
});

function post(port: number, body: unknown, token?: string) {
  return new Promise<{ status: number; json: unknown }>((resolve, reject) => {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (token !== undefined) headers.authorization = `Bearer ${token}`;
    const req = request({ host: '127.0.0.1', port, path: '/v1/invoke', method: 'POST', headers }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, json: data ? JSON.parse(data) : undefined }));
    });
    req.on('error', reject);
    req.end(JSON.stringify(body));
  });
}

it('invokes the named workspace tool for an authenticated caller and refuses everyone else', async () => {
  const calls: { tool: string; args: unknown }[] = [];
  const server = await startAutomationServer({
    token: 'tok-123',
    invoke: async (tool, args) => {
      calls.push({ tool, args });
      if (tool === 'missing') throw Object.assign(new Error('no such tool'), { code: 'NOT_FOUND' });
      return { ok: true, echo: args };
    },
  });
  close = server.close;

  expect(await post(server.port, { tool: 'routines.list', args: {} })).toMatchObject({ status: 401 });
  expect(await post(server.port, { tool: 'routines.list', args: {} }, 'wrong')).toMatchObject({ status: 401 });

  const ok = await post(server.port, { tool: 'routines.list', args: { limit: 2 } }, 'tok-123');
  expect(ok).toEqual({ status: 200, json: { ok: true, echo: { limit: 2 } } });
  expect(calls).toEqual([{ tool: 'routines.list', args: { limit: 2 } }]);

  expect(await post(server.port, { tool: 'missing', args: {} }, 'tok-123')).toMatchObject({ status: 404 });
});
