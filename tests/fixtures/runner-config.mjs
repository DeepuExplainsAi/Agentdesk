process.stdin.resume();
process.stdin.on('end', () => {
  process.stdout.write(
    JSON.stringify({ type: 'delta', text: `${process.argv[2]}:${process.env.TEST_LABEL}` }) + '\n',
  );
  process.stdout.write(JSON.stringify({ type: 'finish' }) + '\n');
});
