// Fake OpenAI-compatible provider for the on-screen checks. It answers in plain JSON (the parser's
// non-stream branch). A user message that contains "schedule" makes it ask for schedule_task, once per
// request chain. After a tool result it answers "Result received."; otherwise "Reply to: <message>".
// A user message containing "think" gets a reply with reasoning_content and an answer.
// `log` records every request in order, so a check can see what the model received.
import { createServer, type Server } from 'node:http';
import { freePort } from './ready.mts';

export type FakeProvider = {
  port: number;
  log: string[];
  toolMessages: { content: string }[];
  close: () => void;
};

export async function startFakeProvider(): Promise<FakeProvider> {
  const log: string[] = [];
  const toolMessages: { content: string }[] = [];
  let calls = 0;
  const port = await freePort();
  const server: Server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const data = JSON.parse(body || '{}');
      const messages: any[] = data.messages || [];
      for (const m of messages)
        if (m.role === 'tool') toolMessages.push({ content: String(m.content) });
      const lastUser = String(
        [...messages].reverse().find((m) => m.role === 'user')?.content ?? '',
      );
      const answered = messages[messages.length - 1]?.role === 'tool';
      // Batch 25 D2: a plain server error, not a rate limit, so the turn's notice is the generic one.
      if (/boom/i.test(lastUser)) {
        log.push('server-error');
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'internal' } }));
        return;
      }
      if (/ratelimit/i.test(lastUser)) {
        log.push('rate-limit');
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'rate limited' } }));
        return;
      }
      let message: any;
      if (answered) {
        log.push('tool-result');
        message = { role: 'assistant', content: 'Result received.' };
      } else if (/schedule/i.test(lastUser)) {
        calls++;
        log.push('tool-call:' + lastUser);
        message = {
          role: 'assistant',
          content: null,
          tool_calls: [
            {
              id: 'call' + calls,
              type: 'function',
              function: {
                name: 'schedule_task',
                arguments: JSON.stringify({
                  name: lastUser.replace(/\s+/g, ' ').slice(0, 30),
                  prompt: 'Review the open items',
                  cron: '0 9 * * 1-5',
                  timezone: 'Asia/Kolkata',
                }),
              },
            },
          ],
        };
      } else if (/think/i.test(lastUser)) {
        // Reasoning travels in its own field, apart from the answer.
        log.push('reasoning:' + lastUser);
        message = {
          role: 'assistant',
          content: 'Answer: 42.',
          reasoning_content: 'Working out the units first.',
        };
      } else {
        log.push('reply:' + lastUser);
        message = { role: 'assistant', content: 'Reply to: ' + lastUser };
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [
            { index: 0, message, finish_reason: message.tool_calls ? 'tool_calls' : 'stop' },
          ],
        }),
      );
    });
  });
  await new Promise<void>((r) => server.listen(port, '127.0.0.1', () => r()));
  return { port, log, toolMessages, close: () => server.close() };
}
