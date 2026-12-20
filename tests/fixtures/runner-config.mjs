import { createHash } from 'node:crypto';
// The saved environment label is a runner secret value, so the child reports a hash of it, not the value.
const tag = (v) => createHash('sha256').update(String(v)).digest('hex').slice(0, 12);
process.stdin.resume();
process.stdin.on('end', () => {
  process.stdout.write(
    JSON.stringify({ type: 'delta', text: `${tag(process.argv[2])}:${tag(process.env.TEST_LABEL)}` }) + '\n',
  );
  process.stdout.write(JSON.stringify({ type: 'finish' }) + '\n');
});
