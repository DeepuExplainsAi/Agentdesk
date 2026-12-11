// Proves what an installer carries: the file count, the largest included asset, and whether any
// audit screenshot under artifacts/ is included. Exit 1 when an artifacts image is found.
//   --stage   the repository file set that desktop/electron-builder.yml selects
//   --app     a packaged app directory (for example the extracted AppImage resources/app)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { minimatch } from 'minimatch';

export type Entry = { path: string; bytes: number };

const IMAGE = /\.(png|jpe?g|webp|gif)$/i;
const AUDIT = /(^|\/)artifacts\//;

/** The `files:` list of the electron-builder config, in order, negations kept as written. */
export function filePatterns(yamlText: string): string[] {
  const out: string[] = [];
  let inFiles = false;
  for (const line of yamlText.split('\n')) {
    if (/^files:\s*$/.test(line)) {
      inFiles = true;
      continue;
    }
    if (inFiles && /^\S/.test(line)) break;
    if (!inFiles) continue;
    const m = /^\s+-\s+'?([^'\s][^']*?)'?\s*$/.exec(line);
    if (m) out.push(m[1]);
  }
  return out;
}

/** The files the patterns select: a positive pattern includes, a `!` pattern removes, in order. */
export function packageEntries(patterns: string[], files: string[]): string[] {
  return files.filter((file) => {
    let included = false;
    for (const pattern of patterns) {
      const negate = pattern.startsWith('!');
      if (minimatch(file, negate ? pattern.slice(1) : pattern, { dot: true })) included = !negate;
    }
    return included;
  });
}

/** Relative file paths under root, with forward slashes. node_modules and .git are skipped. */
export function walkFiles(root: string): string[] {
  const out: string[] = [];
  const visit = (dir: string) => {
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules' && entry.name !== '.git') visit(rel);
      } else if (entry.isFile()) out.push(rel);
    }
  };
  visit('');
  return out;
}

export function inspectPackage(entries: Entry[]) {
  let largest: Entry | null = null;
  let totalBytes = 0;
  for (const e of entries) {
    totalBytes += e.bytes;
    if (!largest || e.bytes > largest.bytes) largest = e;
  }
  return {
    count: entries.length,
    totalBytes,
    largest: largest ? { path: largest.path, bytes: largest.bytes } : null,
    artifactImages: entries
      .map((e) => e.path)
      .filter((path) => AUDIT.test(path) && IMAGE.test(path)),
  };
}

function sized(root: string, paths: string[]): Entry[] {
  return paths.map((path) => ({ path, bytes: statSync(join(root, path)).size }));
}

function main(args: string[]) {
  const [mode, dir] = args;
  let entries: Entry[];
  if (mode === '--stage') {
    const config = readFileSync('desktop/electron-builder.yml', 'utf8');
    entries = sized('.', packageEntries(filePatterns(config), walkFiles('.')));
  } else if (mode === '--app' && dir) {
    entries = sized(dir, walkFiles(dir));
  } else {
    console.error('usage: desktop-package-proof.mts --stage | --app <dir>');
    return 2;
  }
  const report = { mode, ...inspectPackage(entries) };
  console.log(JSON.stringify(report, null, 2));
  return report.artifactImages.length ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  process.exitCode = main(process.argv.slice(2));
