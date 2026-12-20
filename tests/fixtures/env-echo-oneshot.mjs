// One-shot provider: echoes a value from its environment as a delta, then finishes. Used by the stdout redaction test.
process.stdin.resume();
process.stdin.on('end', () => {
  process.stdout.write(JSON.stringify({ type: 'delta', text: process.env.AGENTDESK_FIXTURE_VALUE || '' }) + '\n');
  process.stdout.write(JSON.stringify({ type: 'finish' }) + '\n');
});
