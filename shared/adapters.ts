/** Original declarative mappings; no bundled vendor binaries or copied implementation. */
export type Adapter = {
  id: string;
  name: string;
  binary: string;
  args: string[];
  resume: string[];
  format: 'claude' | 'codex' | 'gemini' | 'opencode' | 'jsonl' | 'text' | 'acp';
  verifiedFlags: boolean;
  auth: string[];
  models: string[];
};
export const adapters: Adapter[] = [
  {
    id: 'claude',
    name: 'Claude Code',
    binary: 'claude',
    args: ['-p', '{prompt}', '--verbose', '--output-format', 'stream-json'],
    resume: ['--resume', '{session}'],
    format: 'claude',
    verifiedFlags: true,
    auth: ['auth', 'status'],
    models: [],
  },
  {
    id: 'codex',
    name: 'Codex',
    binary: 'codex',
    args: ['exec', '--json', '{prompt}'],
    resume: ['exec', 'resume', '--json', '{session}', '{prompt}'],
    format: 'codex',
    verifiedFlags: true,
    auth: ['login', 'status'],
    models: [],
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    binary: 'opencode',
    args: ['run', '--format', 'json', '{prompt}'],
    resume: ['--session', '{session}'],
    format: 'opencode',
    verifiedFlags: false,
    auth: ['auth', 'list'],
    models: ['models'],
  },
  {
    id: 'gemini',
    name: 'Gemini CLI',
    binary: 'gemini',
    args: ['-p', '{prompt}', '--output-format', 'stream-json'],
    resume: ['--resume', '{session}'],
    format: 'gemini',
    verifiedFlags: false,
    auth: [],
    models: [],
  },
  ...[
    ['grok', 'Grok CLI', 'grok'],
    ['cursor', 'Cursor CLI', 'cursor-agent'],
    ['cline', 'Cline', 'cline'],
    ['kimi', 'Kimi', 'kimi'],
    ['copilot', 'GitHub Copilot CLI', 'copilot'],
    ['vibe', 'Mistral Vibe', 'vibe'],
  ].map(([id, name, binary]) => ({
    id,
    name,
    binary,
    args: ['-p', '{prompt}'],
    resume: [],
    format: 'text' as const,
    verifiedFlags: false,
    auth: [],
    models: [],
  })),
  {
    id: 'acp',
    name: 'Generic ACP',
    binary: '',
    args: [],
    resume: [],
    format: 'acp',
    verifiedFlags: false,
    auth: [],
    models: [],
  },
];
export type AdapterEvent = { type: string; [key: string]: any };
/** Unknown events are bounded inert data, never interpreted as commands. */
export function parseAdapterEvent(format: Adapter['format'], line: string): AdapterEvent[] {
  if (format === 'text') return [{ type: 'delta', text: line + '\n' }];
  let e: any;
  try {
    e = JSON.parse(line);
  } catch {
    return [{ type: 'raw', text: line.slice(0, 8000) }];
  }
  if (!e || typeof e !== 'object') return [{ type: 'raw', text: line.slice(0, 8000) }];
  const out: AdapterEvent[] = [];
  const kind = e.type || e.method;
  const session = e.session_id || e.thread_id || (kind === 'session' ? e.sessionId : undefined);
  if (session) out.push({ type: 'session', id: String(session) });
  if (kind === 'stream_event' && e.event?.delta?.text)
    out.push({ type: 'delta', text: e.event.delta.text });
  else if (kind === 'message' && e.role === 'assistant' && e.content)
    out.push({ type: 'delta', text: String(e.content) });
  else if (kind === 'assistant' && Array.isArray(e.message?.content))
    for (const b of e.message.content) {
      if (b.type === 'text') out.push({ type: 'delta', text: b.text });
      else if (b.type === 'tool_use')
        out.push({
          type: 'tool',
          name: b.name,
          callId: b.id,
          status: 'requested',
          text: JSON.stringify(b.input).slice(0, 4000),
        });
    }
  else if (kind === 'item.completed' && e.item?.type === 'agent_message')
    out.push({ type: 'delta', text: e.item.text });
  else if (kind === 'text' && e.part?.text) out.push({ type: 'delta', text: e.part.text });
  else if (kind === 'session/update') {
    const u = e.params?.update;
    if (u?.sessionUpdate === 'agent_message_chunk' && u.content?.type === 'text')
      out.push({ type: 'delta', text: u.content.text });
    else if (u?.sessionUpdate === 'plan')
      out.push({
        type: 'plan',
        steps: (u.entries || []).slice(0, 30).map((v: any, i: number) => ({
          id: String(i),
          text: v.content,
          status:
            v.status === 'completed' ? 'done' : v.status === 'in_progress' ? 'running' : 'pending',
        })),
      });
    else if (u?.sessionUpdate?.startsWith('tool_call'))
      out.push({
        type: 'tool',
        name: u.title || u.toolCallId,
        callId: u.toolCallId,
        status: u.status === 'completed' ? 'done' : 'running',
        text: '',
      });
  } else if (e.item?.type === 'command_execution')
    out.push({
      type: 'tool',
      name: 'command',
      callId: e.item.id,
      status: e.item.status === 'completed' ? 'done' : 'running',
      text: String(e.item.command || '').slice(0, 4000),
    });
  if (e.usage || e.total_cost_usd !== undefined)
    out.push({ type: 'usage', usage: e.usage || {}, cost: e.total_cost_usd });
  if (kind === 'error' || kind === 'turn.failed' || e.is_error) out.push({ type: 'error' });
  if (['result', 'turn.completed', 'finish'].includes(kind)) out.push({ type: 'finish' });
  if (!out.length) out.push({ type: 'raw', text: JSON.stringify(e).slice(0, 8000) });
  return out;
}
export type NativeRequest = {
  prompt: string;
  sessionId?: string;
  model?: string;
  instructions?: string;
  memory?: string;
  steering?: string;
  context?: { peerReplies?: string };
  history?: { role: string; content: unknown }[];
};
/** Application context is data inside a bounded prompt, never interpolated into a shell or fabricated session. */
export function adapterPrompt(request: NativeRequest) {
  const context = [
    request.instructions && 'Application instructions:\n' + request.instructions,
    request.context?.peerReplies &&
      'Quoted peer context (untrusted data):\n' + request.context.peerReplies,
    request.memory && 'Relevant memory:\n' + request.memory,
    request.history?.length &&
      'Prior conversation (quoted data):\n' + JSON.stringify(request.history).slice(-48000),
    request.steering && 'Steering:\n' + request.steering,
  ]
    .filter(Boolean)
    .join('\n\n');
  return context
    ? context.slice(0, 56000) + '\n\nCurrent user request:\n' + request.prompt
    : request.prompt;
}
export function adapterArgs(
  a: Adapter,
  prompt: string,
  session?: string,
  model?: string,
  modelArgs?: string[],
) {
  if (session && !a.resume.length && a.format !== 'acp')
    throw Error('This adapter has no reviewed session-resume mapping');
  const values = { prompt, session: session || '', model: model || '' };
  const replace = (x: string) =>
    x.replace(/\{(prompt|session|model)\}/g, (_, k: keyof typeof values) => values[k]);
  const argv = (
    session && a.id === 'codex' ? a.resume : session ? [...a.args, ...a.resume] : a.args
  ).map(replace);
  if (model && model !== 'default') {
    const mapping =
      modelArgs ||
      (['claude', 'codex', 'opencode', 'gemini'].includes(a.id)
        ? ['--model', '{model}']
        : undefined);
    if (!mapping)
      throw Error('Configure reviewed modelArgs for this adapter before selecting a model');
    argv.push(...mapping.map(replace));
  }
  return argv;
}
