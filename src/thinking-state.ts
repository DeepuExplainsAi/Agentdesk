// The Thinking section's open state, kept per turn in this browser. Collapsed is the default.
const KEY = 'agentdesk.thinkingOpen.';

export function thinkingOpen(messageId: string): boolean {
  try {
    return globalThis.localStorage?.getItem(KEY + messageId) === '1';
  } catch {
    return false;
  }
}

export function setThinkingOpen(messageId: string, open: boolean): void {
  try {
    if (open) globalThis.localStorage?.setItem(KEY + messageId, '1');
    else globalThis.localStorage?.removeItem(KEY + messageId);
  } catch {
    /* storage can be unavailable (private mode); the section then stays collapsed */
  }
}
