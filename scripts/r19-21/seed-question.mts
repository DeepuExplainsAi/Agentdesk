// Seeds one pending question straight into the stack's SQLite database (documents table, the same
// row shape server/core.ts askQuestion writes), so a probe can show the question surface without
// driving the agent. The page must be reloaded afterwards so the snapshot picks the row up.
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';

export type SeedQuestionOptions = {
  dataDir: string;
  agentId: string;
  conversationId: string;
  text: string;
  options: { label: string; hint: string }[];
};

export function seedPendingQuestion(opts: SeedQuestionOptions): string {
  const db = new DatabaseSync(join(opts.dataDir, 'agentdesk.db'));
  try {
    db.exec('PRAGMA busy_timeout=5000;');
    const id = 'question-probe-' + randomUUID();
    const row = {
      id,
      agentId: opts.agentId,
      conversationId: opts.conversationId,
      text: opts.text,
      options: opts.options,
      status: 'pending',
      createdAt: Date.now(),
    };
    db.prepare('INSERT INTO documents VALUES(?,?,?) ON CONFLICT(collection,id) DO UPDATE SET data=excluded.data').run(
      'questions',
      id,
      JSON.stringify(row),
    );
    return id;
  } finally {
    db.close();
  }
}
