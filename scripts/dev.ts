import { spawn } from 'node:child_process';
const children = [
  spawn('npx', ['tsx', 'watch', 'server/index.ts'], { stdio: 'inherit' }),
  spawn('npx', ['vite', '--host', '0.0.0.0'], { stdio: 'inherit' }),
];
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    children.forEach((c) => c.kill(signal));
    process.exit();
  });
for (const child of children)
  child.on('exit', (code) => {
    children.forEach((c) => c.kill());
    process.exit(code ?? 0);
  });
