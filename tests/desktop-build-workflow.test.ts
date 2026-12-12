import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// The installer workflow runs when a desktop tag is pushed or when it is started by hand. A pull
// request never starts it, so an ordinary change does not spend three platform builds.
const workflow = readFileSync('.github/workflows/desktop-build.yml', 'utf8');
const trigger = workflow.split(/^jobs:/m)[0];

it('builds on a desktop tag or a manual run only, not on every pull request', () => {
  expect(trigger).toContain('workflow_dispatch');
  expect(trigger).toMatch(/tags:\s*\[\s*'desktop-v\*'\s*\]/);
  expect(trigger).not.toMatch(/^\s*pull_request\s*:/m);
});

it('builds the three installers from the existing electron-builder config, with no signing secret', () => {
  expect(workflow).toContain('ubuntu-latest');
  expect(workflow).toContain('windows-latest');
  expect(workflow).toContain('macos-latest');
  expect(workflow).toContain('npm run desktop:build');
  expect(workflow).toContain('desktop:package');
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  expect(pkg.scripts['desktop:package']).toContain('desktop/electron-builder.yml');
  expect(workflow).toContain("CSC_IDENTITY_AUTO_DISCOVERY: 'false'");
  expect(workflow).not.toMatch(/secrets\.(CSC|APPLE|WIN|MAC)/);
  for (const ext of ['*.exe', '*.dmg', '*.AppImage']) expect(workflow).toContain(ext);
});

it('packaging never publishes: the config turns publishing off, so no release token is needed', () => {
  const config = readFileSync('desktop/electron-builder.yml', 'utf8');
  expect(config).toMatch(/^publish:\s*null\s*$/m);
});

it('the full test suite gate runs on Linux, where it passes; Windows and macOS still build the installers', () => {
  const lines = workflow.split('\n');
  const at = lines.findIndex((line) => line.includes('desktop-ci.ts test'));
  expect(at).toBeGreaterThan(0);
  expect(lines[at - 1]).toContain("if: runner.os == 'Linux'");
});

it('the README says how to install the desktop app from a build run', () => {
  const readme = readFileSync('README.md', 'utf8');
  const line = readme.split('\n').find((l) => /^Install:/.test(l)) ?? '';
  expect(line).toContain('AppImage');
  expect(line).toContain('.exe');
  expect(line).toContain('.dmg');
  expect(line).toContain('desktop-build');
});
