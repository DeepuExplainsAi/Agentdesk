import { build } from 'esbuild';
import { iconPng } from './icon';
import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
mkdirSync('desktop-runtime', { recursive: true });
mkdirSync('desktop/assets', { recursive: true });
writeFileSync('desktop/assets/icon.png', iconPng());
await build({
  entryPoints: ['desktop/main.ts', 'desktop/preload.ts'],
  outdir: 'desktop-runtime',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outExtension: { '.js': '.cjs' },
  external: ['electron'],
  target: 'node22',
});
await build({
  entryPoints: ['server/index.ts'],
  outfile: 'desktop-runtime/server.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  target: 'node22',
});
await build({
  entryPoints: ['desktop/worker.ts'],
  outfile: 'desktop-runtime/worker.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  external: ['./server.mjs'],
  target: 'node22',
});

copyFileSync('server/demo-provider.mjs', 'desktop-runtime/demo-provider.mjs');
