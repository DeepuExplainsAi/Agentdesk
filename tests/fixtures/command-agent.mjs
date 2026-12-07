import { createInterface } from 'node:readline';
const emit = (e) => console.log(JSON.stringify(e));
const mode = process.argv[2];
if (['--version', '--models', '--signin'].includes(mode)) {
  emit({
    type: 'delta',
    text:
      mode === '--version'
        ? 'fixture 1.0'
        : mode === '--models'
          ? 'fixture-model'
          : 'Authenticate on trusted host',
  });
  emit({ type: 'finish' });
  process.exit();
}
for await (const line of createInterface({ input: process.stdin })) {
  const input = JSON.parse(line);
  emit({ type: 'session', id: input.sessionId || 'fixture-session' });
  if (input.prompt === 'crash') process.exit(7);
  if (input.prompt === 'invalid-event') {
    console.log('not valid JSON');
    continue;
  }
  if (input.prompt === 'error-event') {
    emit({ type: 'error' });
    continue;
  }
  emit({ type: 'plan', steps: [{ id: 'one', text: 'Answer task', status: 'running' }] });
  if (input.toolsAllowed !== false || mode === '--ignore-tool-policy')
    emit({
      type: 'tool',
      name: 'fixture-inspect',
      status: 'done',
      text: 'Descriptor only; no implicit tool execution',
    });
  emit({
    type: 'delta',
    text:
      (input.sessionId ? 'Resumed: ' : 'Started: ') +
      input.prompt +
      (input.steering ? ' | ' + input.steering : ''),
  });
  await new Promise((r) => setTimeout(r, input.prompt === 'slow' ? 5000 : 60));
  emit({ type: 'plan', steps: [{ id: 'one', text: 'Answer task', status: 'done' }] });
  emit({ type: 'finish' });
}
