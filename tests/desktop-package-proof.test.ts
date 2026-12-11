import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  filePatterns,
  packageEntries,
  inspectPackage,
  walkFiles,
  repositoryPackageFiles,
} from '../scripts/desktop-package-proof.mts';

// The installer ships the files listed in desktop/electron-builder.yml. Audit screenshots under
// artifacts/ must never be among them, while the PNG icons the app needs stay in.
const config = readFileSync('desktop/electron-builder.yml', 'utf8');

it('reads the files list from the electron-builder config, negations included', () => {
  const patterns = filePatterns(config);
  expect(patterns).toContain('dist/**');
  expect(patterns).toContain('!artifacts/**');
});

it('keeps the files the rules include and drops the excluded audit screenshots', () => {
  const kept = packageEntries(
    ['dist/**', 'desktop/assets/**', '!artifacts/**'],
    ['dist/index.html', 'desktop/assets/icon.png', 'artifacts/r19-21/screens/01.png'],
  );
  expect(kept).toEqual(['dist/index.html', 'desktop/assets/icon.png']);
});

it('reports an artifacts image as a leak, with the file count and the largest asset', () => {
  const report = inspectPackage([
    { path: 'resources/app/dist/index.html', bytes: 900 },
    { path: 'resources/app/desktop/assets/icon.png', bytes: 4096 },
    { path: 'resources/app/artifacts/r19-21/screens/01.png', bytes: 2_000_000 },
  ]);
  expect(report.count).toBe(3);
  expect(report.largest).toEqual({
    path: 'resources/app/artifacts/r19-21/screens/01.png',
    bytes: 2_000_000,
  });
  expect(report.artifactImages).toEqual(['resources/app/artifacts/r19-21/screens/01.png']);
});

it('the repository file set, as the installer would select it, has no artifacts image', () => {
  const selected = packageEntries(filePatterns(config), walkFiles('.'));
  expect(selected.length).toBeGreaterThan(0);
  expect(inspectPackage(selected.map((path) => ({ path, bytes: 0 }))).artifactImages).toEqual([]);
});

it('the workflow checks the packaged Linux app for artifacts images after the build', () => {
  const workflow = readFileSync('.github/workflows/desktop-build.yml', 'utf8');
  expect(workflow).toContain('desktop-package-proof');
  expect(workflow).toContain('--appimage-extract');
});

it('a packaged app walk keeps its node_modules: electron-builder ships the production dependencies there', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-package-walk-'));
  try {
    mkdirSync(join(dir, 'node_modules', 'dep'), { recursive: true });
    writeFileSync(join(dir, 'node_modules', 'dep', 'index.js'), 'x');
    writeFileSync(join(dir, 'main.cjs'), 'y');
    expect(walkFiles(dir, ['.git']).sort()).toEqual(['main.cjs', 'node_modules/dep/index.js']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('the repository stage includes the production dependencies, so the largest asset is found', () => {
  const entries = repositoryPackageFiles();
  expect(entries.some((e) => e.path.startsWith('node_modules/'))).toBe(true);
  expect(inspectPackage(entries).largest?.path.startsWith('node_modules/')).toBe(true);
});
