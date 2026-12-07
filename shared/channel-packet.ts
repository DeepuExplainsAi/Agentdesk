export function memberPacket(input: {
  memberId: string;
  answerers: { id: string; name: string }[];
  requestSequence: number;
  cursor: number;
  seenMessageIds?: string[];
  replies: { id: string; memberId: string; sequence: number; text: string }[];
}) {
  const seen = new Set(input.seenMessageIds);
  const eligible = input.replies.filter(
    (r) =>
      r.memberId !== input.memberId &&
      (input.seenMessageIds ? !seen.has(r.id) : r.sequence > input.cursor) &&
      r.sequence < input.requestSequence,
  );
  let budget = 16000;
  const updates: string[] = [],
    messageIds: string[] = [];
  for (const r of eligible) {
    if (budget <= 0) break;
    const text = r.memberId + ': ' + r.text;
    // A single oversized reply gets a bounded excerpt; never mark a wholly omitted reply seen.
    if (text.length > budget && updates.length) break;
    const excerpt = text.slice(0, budget);
    updates.push(excerpt);
    messageIds.push(r.id);
    budget -= excerpt.length + 1;
  }
  return {
    text:
      'Other answerers for this request: ' +
      input.answerers
        .filter((a) => a.id !== input.memberId)
        .map((a) => a.name)
        .join(', ') +
      '. Current-request replies are excluded. Prior follow-up updates:\n' +
      updates.join('\n'),
    messageIds,
    cursor: Math.max(input.cursor, input.requestSequence - 1),
  };
}
