// Spec file 01 row 102 (AUD-01-102): an MCP server that refuses every request with an error message that carries a
// credential. The client must not echo that message back.
import { createInterface } from 'node:readline';

createInterface({ input: process.stdin }).on('line', (line) => {
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }
  if (msg.id === undefined) return;
  process.stdout.write(
    JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: 'token sk-LIVE-SECRET-991 was rejected' } }) + '\n',
  );
});
