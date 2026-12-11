import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline';
for await (const line of createInterface({ input: process.stdin })) {
  const message = JSON.parse(line);
  if (!message.id) continue;
  if (process.argv.includes('--hang')) continue;
  // Batch 24o item 2: the server stops after it has answered initialize, before the tool call.
  if (process.argv.includes('--exit-mid') && message.method !== 'initialize') process.exit(3);
  if (process.argv.includes('--oversize')) {
    process.stdout.write('x'.repeat(300000));
    continue;
  }
  const result =
    message.method === 'initialize'
      ? { protocolVersion: '2024-11-05', capabilities: { tools: {} } }
      : message.method === 'tools/list'
        ? {
            tools: [
              { name: 'echo', description: 'Fixture echo only', inputSchema: { type: 'object' } },
            ],
          }
        : {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  args: message.params.arguments,
                  argv: process.argv.slice(2),
                  inheritedKey: !!process.env.OPENROUTER_API_KEY,
                  accountFingerprint: process.env.MCP_ACCESS_TOKEN
                    ? createHash('sha256').update(process.env.MCP_ACCESS_TOKEN).digest('hex')
                    : null,
                }),
              },
            ],
          };
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: message.id, result }) + '\n');
}
