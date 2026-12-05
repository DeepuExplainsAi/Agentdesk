import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { commandSchemas } from '../shared/contracts';
import { invoke, httpCall } from './client';
import type { Snapshot } from '../shared/types';
const [action, ...args] = process.argv.slice(2);
async function main() {
  if (!action || ['help', '--help', '-h'].includes(action)) {
    console.log(
      `AgentDesk — local workspace CLI\n\n  list                          List agents\n  run "Agent name" "Prompt"      Send a message\n  run "Agent name" "Prompt" --wait\n  call <command> '<JSON input>'  Call any shared command\n  http <path> '<JSON>' [GET]     Dedicated account/team API route\n  schema                        Print command input schemas\n\nStart the web server first. Uses its private local token.\nAGENTDESK_DATA_DIR and AGENTDESK_API_URL override local defaults.`,
    );
    return;
  }
  if (action === 'http') {
    console.log(
      JSON.stringify(
        await httpCall(args[0], JSON.parse(args[1] || '{}'), args[2] === 'GET' ? 'GET' : 'POST'),
        null,
        2,
      ),
    );
    return;
  }
  if (action === 'schema') {
    console.log(
      JSON.stringify(
        Object.fromEntries(
          Object.entries(commandSchemas).map(([name, s]) => [
            name,
            z.toJSONSchema(s, { io: 'input' }),
          ]),
        ),
        null,
        2,
      ),
    );
    return;
  }
  if (action === 'call') {
    if (!args[0]) throw new Error('Specify a command');
    console.log(JSON.stringify(await invoke(args[0], JSON.parse(args[1] || '{}')), null, 2));
    return;
  }
  const s = (await invoke('workspace.snapshot')) as Snapshot;
  if (action === 'list') {
    console.table(
      s.agents.map((a) => ({
        id: a.id,
        name: a.name,
        role: a.title,
        provider: a.provider,
        model: a.model,
        status: a.status,
      })),
    );
    return;
  }
  if (action === 'run') {
    const agent = s.agents.find((a) => a.id === args[0] || a.name === args[0]);
    if (!agent) throw new Error('Agent not found. Use `npm run cli -- list`.');
    if (!args[1]) throw new Error('Provide a prompt');
    const d = await invoke('message.send', {
      agentId: agent.id,
      clientMessageId: randomUUID(),
      text: args[1],
    });
    if (!args.includes('--wait')) {
      console.log(JSON.stringify(d, null, 2));
      return;
    }
    const deadline = Date.now() + 600000;
    while (Date.now() < deadline) {
      const state = (await invoke('workspace.snapshot')) as Snapshot;
      const delivery = state.deliveries.find((v) => v.id === d.id);
      if (!delivery) throw new Error('Delivery was removed');
      if (['complete', 'stopped', 'error'].includes(delivery.status)) {
        const response = state.messages.find(
          (m) => m.deliveryId === d.id && m.role === 'assistant',
        );
        console.log(response?.text || delivery.error || delivery.status);
        if (delivery.status === 'error') process.exitCode = 1;
        return;
      }
      await new Promise((r) => setTimeout(r, 350));
    }
    throw new Error('Wait timed out; the delivery remains in the workspace.');
  }
  throw new Error('Unknown action. Use --help.');
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
