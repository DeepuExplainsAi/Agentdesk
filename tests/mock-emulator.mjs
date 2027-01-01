// Local mock of the external services the app talks to: an OpenAI-compatible model API, an OAuth token endpoint,
// and a webhook sink. Plain Node, no dependencies, no real keys, logins or cloud calls.
// Run directly to listen on MOCK_PORT (default 4010). Error states are chosen by the model name or path.
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

export const MOCK_TOKEN = 'mock-token-0001';
const MODELS = ['mock-chat', 'mock-reasoning', 'error-429', 'error-500'];

function send(res, status, body, headers = {}) {
  const payload = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1024 * 1024) reject(new Error('body too large'));
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function authorized(req) {
  return req.headers.authorization === `Bearer ${MOCK_TOKEN}`;
}

export function createMockEmulator() {
  const received = [];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://mock.local');
    const raw = await readBody(req).catch(() => '');
    if (url.pathname === '/health') return send(res, 200, { ok: true });
    if (url.pathname === '/received') return send(res, 200, received);

    if (url.pathname === '/v1/models' && req.method === 'GET') {
      if (!authorized(req))
        return send(res, 401, {
          error: { message: 'Invalid API key', type: 'invalid_request_error' },
        });
      return send(res, 200, {
        object: 'list',
        data: MODELS.map((id) => ({ id, object: 'model', owned_by: 'mock' })),
      });
    }

    if (url.pathname === '/v1/chat/completions' && req.method === 'POST') {
      if (!authorized(req))
        return send(res, 401, {
          error: { message: 'Invalid API key', type: 'invalid_request_error' },
        });
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return send(res, 400, {
          error: { message: 'Malformed JSON body', type: 'invalid_request_error' },
        });
      }
      if (body.model === 'error-429')
        return send(
          res,
          429,
          { error: { message: 'Rate limit reached', type: 'rate_limit_error' } },
          { 'retry-after': '2' },
        );
      if (body.model === 'error-500')
        return send(res, 500, { error: { message: 'Upstream failure', type: 'server_error' } });
      const last = Array.isArray(body.messages)
        ? body.messages[body.messages.length - 1]
        : undefined;
      const text = typeof last?.content === 'string' ? last.content : '';
      return send(res, 200, {
        id: 'chatcmpl-mock-' + received.length,
        object: 'chat.completion',
        created: 1767225600,
        model: body.model ?? 'mock-chat',
        choices: [
          {
            index: 0,
            message: { role: 'assistant', content: `mock reply: ${text.slice(0, 200)}` },
            finish_reason: 'stop',
          },
        ],
        usage: { prompt_tokens: 12, completion_tokens: 6, total_tokens: 18 },
      });
    }

    if (url.pathname === '/oauth/token' && req.method === 'POST') {
      const form = new URLSearchParams(raw);
      if (form.get('code') !== 'mock-code') return send(res, 400, { error: 'invalid_grant' });
      return send(res, 200, { access_token: MOCK_TOKEN, token_type: 'Bearer', expires_in: 3600 });
    }

    if (url.pathname === '/webhook' && req.method === 'POST') {
      received.push({ path: url.pathname, body: raw.slice(0, 4096) });
      return send(res, 202, { accepted: true });
    }

    return send(res, 404, { error: { message: 'Not found' } });
  });
  return { server, received };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.MOCK_PORT ?? 4010);
  const { server } = createMockEmulator();
  server.listen(port, '127.0.0.1', () => console.log(`mock emulator on 127.0.0.1:${port}`));
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
