import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline';
import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
for await (const line of createInterface({ input: process.stdin })) {
  const message = JSON.parse(line);
  if (!message.id) continue;
  if (process.argv.includes('--hang')) continue;
  // Batch 24o item 2: the server stops after it has answered initialize, before the tool call.
  if (process.argv.includes('--exit-mid') && message.method !== 'initialize') process.exit(3);
  // Review finding (Batch 25): every tools/call that arrives is counted, and the server stops without answering.
  const countFile = process.argv
    .find((a) => a.startsWith('--count-calls='))
    ?.slice('--count-calls='.length);
  if (countFile && message.method === 'tools/call') {
    appendFileSync(countFile, 'call\n');
    process.exit(3);
  }
  // Review finding (Batch 25): stop once before the first request is dispatched (during initialize).
  const initMarker = process.argv
    .find((a) => a.startsWith('--exit-init-once='))
    ?.slice('--exit-init-once='.length);
  if (initMarker && message.method === 'initialize' && !existsSync(initMarker)) {
    writeFileSync(initMarker, 'stopped at init');
    process.exit(3);
  }
  // Batch 24o item 4: the first tool call stops the server; the restarted server answers.
  const onceMarker = process.argv
    .find((a) => a.startsWith('--exit-once='))
    ?.slice('--exit-once='.length);
  if (onceMarker && message.method === 'tools/call' && !existsSync(onceMarker)) {
    writeFileSync(onceMarker, 'stopped once');
    process.exit(3);
  }
  // Batch 24o item 3: tools/list works, the tool call is refused.
  if (process.argv.includes('--refuse-call') && message.method === 'tools/call') {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: '2.0',
        id: message.id,
        error: { code: -32000, message: 'refused' },
      }) + '\n',
    );
    continue;
  }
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
