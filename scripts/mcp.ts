import { createInterface } from 'node:readline';
import { handleRequest } from './mcp-protocol';
import { invoke } from './client';
const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
let chain = Promise.resolve();
input.on('line', (line) => {
  if (!line.trim()) return;
  chain = chain
    .then(async () => {
      let response;
      try {
        if (Buffer.byteLength(line) > 8 * 1024 * 1024) throw new Error();
        response = await handleRequest(JSON.parse(line), invoke);
      } catch {
        response = { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } };
      }
      if (response) process.stdout.write(JSON.stringify(response) + '\n');
    })
    .catch(() => {
      process.stderr.write('MCP request failed\n');
    });
});
