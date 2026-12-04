import { createInterface } from 'node:readline';
for await (const line of createInterface({ input: process.stdin })) {
  const message = JSON.parse(line);
  if (!message.id) continue;
  if (process.argv.includes('--hang')) continue;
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
                }),
              },
            ],
          };
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: message.id, result }) + '\n');
}
