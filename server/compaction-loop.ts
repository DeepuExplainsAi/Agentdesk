// Spec file 01 row 83 (AUD-01-083): handoff-compaction loop guard. Pure, in memory, bounded.

export const COMPACTION_LIMITS = {
  handoffAttempts: 3,
  productiveToolCalls: 3,
  originChats: 4096,
  recentTurns: 256,
  windowMs: 60 * 60 * 1000,
  retryEntries: 64,
} as const;

/** A compaction is productive progress only when the turn made at least 3 meaningful tool calls. */
export function compactionIsProductive(toolCalls: number): boolean {
  return toolCalls >= COMPACTION_LIMITS.productiveToolCalls;
}

type Chat = { streakCount: number; streakStart: number; turns: number[] };

export class CompactionLoopGuard {
  private chats = new Map<string, Chat>();
  private retries: string[] = [];

  /** Records one handoff compaction for a chat. A productive compaction resets the streak. */
  handoff(chatId: string, toolCalls: number, now: number): void {
    let chat = this.chats.get(chatId);
    if (!chat) {
      if (this.chats.size >= COMPACTION_LIMITS.originChats) {
        const oldest = this.chats.keys().next().value as string;
        this.chats.delete(oldest);
      }
      chat = { streakCount: 0, streakStart: now, turns: [] };
    }
    this.chats.delete(chatId);
    chat.turns.push(now);
    if (chat.turns.length > COMPACTION_LIMITS.recentTurns)
      chat.turns.splice(0, chat.turns.length - COMPACTION_LIMITS.recentTurns);
    const inWindow = now - chat.streakStart < COMPACTION_LIMITS.windowMs;
    if (!inWindow) {
      chat.streakCount = 0;
      chat.streakStart = now;
    }
    if (compactionIsProductive(toolCalls)) {
      chat.streakCount = 0;
      chat.streakStart = now;
    } else {
      chat.streakCount += 1;
    }
    this.chats.set(chatId, chat);
  }

  /** True once the chat has used its handoff attempts in a row inside the window. */
  stopped(chatId: string, now: number): boolean {
    const chat = this.chats.get(chatId);
    return (
      !!chat &&
      now - chat.streakStart < COMPACTION_LIMITS.windowMs &&
      chat.streakCount >= COMPACTION_LIMITS.handoffAttempts
    );
  }

  /** Tracks a compaction retry entry; the oldest entry is dropped beyond the cap. */
  retry(key: string): void {
    this.retries.push(key);
    if (this.retries.length > COMPACTION_LIMITS.retryEntries)
      this.retries.splice(0, this.retries.length - COMPACTION_LIMITS.retryEntries);
  }

  trackedChats(): number {
    return this.chats.size;
  }

  trackedTurns(chatId: string): number {
    return this.chats.get(chatId)?.turns.length ?? 0;
  }

  trackedRetries(): number {
    return this.retries.length;
  }
}
