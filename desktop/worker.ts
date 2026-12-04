export {};
// The key travels once over private parent/child IPC, never argv or stdout.
const parent = (process as any).parentPort;
parent.once('message', async (event: any) => {
  const key = event.data?.key;
  if (key !== undefined && !/^[a-f0-9]{64}$/.test(key)) process.exit(1);
  if (key) process.env.AGENTDESK_DESKTOP_KEY = key;
  process.argv.push('--production');
  await import('./server.mjs');
});
