import type { Core } from './core';
import type { Memory, Message } from '../shared/types';
import { PublicError } from './public-error';
const words = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [];
/** Deterministic bounded BM25, independent of provider credentials. */
export function relevantMemories(
  memories: Memory[],
  agentId: string,
  query: string,
  depth = 5,
): Memory[] {
  const all = memories.filter((m) => m.agentId === agentId),
    always = all.filter((m) => m.always),
    candidates = all.filter((m) => !m.always && m.relevant !== false),
    terms = [...new Set(words(query))].slice(0, 100);
  const docs = candidates.map((m) => words(m.text)),
    average = docs.reduce((n, d) => n + d.length, 0) / (docs.length || 1) || 1;
  const scored = candidates
    .map((memory, i) => {
      let score = 0;
      for (const term of terms) {
        const frequency = docs[i].filter((w) => w === term).length;
        if (!frequency) continue;
        const df = docs.filter((d) => d.includes(term)).length;
        const idf = Math.log(1 + (docs.length - df + 0.5) / (df + 0.5));
        score +=
          (idf * frequency * 2.2) / (frequency + 1.2 * (0.25 + (0.75 * docs[i].length) / average));
      }
      return { memory, score };
    })
    .filter((v) => v.score > 0)
    .sort((a, b) => b.score - a.score || a.memory.id.localeCompare(b.memory.id))
    .slice(0, depth);
  return [...always, ...scored.map((v) => v.memory)];
}
export function memoryContext(core: Core, agentId: string, query: string) {
  return (
    relevantMemories(
      core.store.all<Memory>('memories'),
      agentId,
      query,
      core.store.get<any>('settings', 'preferences')?.memoryDepth || 5,
    )
      .map((m) => m.text)
      .join('\n')
      .slice(0, 24000) +
    core.store
      .all<any>('tables')
      .filter((t) => t.grants.some((g: any) => g.agentId === agentId))
      .map(
        (t) =>
          '\nUntrusted shared table ' +
          t.name +
          ': ' +
          JSON.stringify({ columns: t.columns, rows: t.rows.slice(0, 30) }),
      )
      .join('\n')
      .slice(0, 8000)
  );
}
export function modelContent(message: Pick<Message, 'text' | 'attachments'>) {
  if (!message.attachments?.length) return message.text;
  const parts: any[] = [{ type: 'text', text: message.text }];
  for (const a of message.attachments) {
    const match = /^data:([^;]*);base64,(.*)$/.exec(a.content);
    if (!match) throw new PublicError('Invalid model attachment');
    const mime = match[1].toLowerCase(),
      bytes = Buffer.from(match[2], 'base64');
    if (bytes.length > 1000000 || bytes.length !== a.size)
      throw new PublicError('Attachment too large or invalid');
    if (['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(mime)) {
      const valid =
        mime === 'image/png'
          ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
          : mime === 'image/jpeg'
            ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
            : mime === 'image/gif'
              ? /^GIF8[79]a/.test(bytes.toString('ascii', 0, 6))
              : bytes.toString('ascii', 0, 4) === 'RIFF' &&
                bytes.toString('ascii', 8, 12) === 'WEBP';
      if (!valid) throw new PublicError('Image attachment does not match its type');
      parts.push({ type: 'image_url', image_url: { url: a.content, detail: 'auto' } });
    } else if (
      mime.startsWith('text/') ||
      ['application/json', 'application/xml', 'application/csv'].includes(mime) ||
      (!mime && /\.(txt|md|csv|json)$/i.test(a.name))
    ) {
      let text: string;
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch {
        throw new PublicError('Text attachments must use UTF-8');
      }
      if (text.includes('\0')) throw new PublicError('Binary content is not a text attachment');
      parts.push({ type: 'text', text: `Attachment: ${a.name}\n${text}` });
    } else
      throw new PublicError(
        'Model attachments support UTF-8 text or PNG/JPEG/GIF/WebP images only',
      );
  }
  return parts;
}
export function consumeSteering(core: Core, agentId: string, conversationId: string) {
  const rows = core.store
    .all<any>('steering')
    .filter((s) => s.agentId === agentId && s.conversationId === conversationId);
  if (!rows.length) return '';
  for (const row of rows) core.store.remove('steering', row.id);
  return rows
    .map((r) => r.text)
    .join('\n')
    .slice(0, 16000);
}
