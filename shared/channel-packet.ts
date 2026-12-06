export function memberPacket(input: {
  memberId: string;
  answerers: { id: string; name: string }[];
  requestSequence: number;
  cursor: number;
  replies: { id: string; memberId: string; sequence: number; text: string }[];
}) {
  const updates = input.replies.filter(
    (r) =>
      r.memberId !== input.memberId &&
      r.sequence > input.cursor &&
      r.sequence < input.requestSequence,
  );
  return {
    text:
      'Other answerers for this request: ' +
      input.answerers
        .filter((a) => a.id !== input.memberId)
        .map((a) => a.name)
        .join(', ') +
      '. Current-request replies are excluded. Prior follow-up updates:\n' +
      updates
        .map((r) => r.memberId + ': ' + r.text)
        .join('\n')
        .slice(0, 16000),
    messageIds: updates.map((r) => r.id),
    cursor: Math.max(input.cursor, input.requestSequence - 1),
  };
}
