// Spec file 03, row 52 (AUD-03-020-C): the thread.deletions command. A client that was offline asks for the deleted
// messages of a thread after its last sync; the tombstone table (migration 7) holds the answer.
import type { Core } from './core';

export function registerThreadDeletions(core: Core): void {
  core.handlers.set(
    'thread.deletions',
    async ({ threadId, since }: { threadId: string; since?: string }) => {
      const rows = core.store.db
        .prepare(
          `SELECT message_id, deleted_at FROM thread_message_tombstones
         WHERE thread_id = ? AND (? IS NULL OR deleted_at > ?)
         ORDER BY deleted_at, message_id`,
        )
        .all(threadId, since ?? null, since ?? null) as {
        message_id: string;
        deleted_at: string;
      }[];
      return { deletions: rows.map((r) => ({ messageId: r.message_id, deletedAt: r.deleted_at })) };
    },
  );
}
