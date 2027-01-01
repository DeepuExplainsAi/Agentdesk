import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeLogLine } from '../server/structured-log';
import { registerSecretValue, clearSecretValues } from '../server/secret-redaction';

// Spec file 03 row 159 (AUD-03-076), slice C: global log redaction. Every structured log line passes through the
// redaction engine before it is written, so a registered provider secret never reaches the log.
beforeEach(() => clearSecretValues());
afterEach(() => {
  vi.restoreAllMocks();
  clearSecretValues();
});

it('writeLogLine redacts registered secret values before it writes', () => {
  const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
  registerSecretValue('sk-live-LOGTEST99');
  writeLogLine(JSON.stringify({ event: 'mcp.failure', detail: 'key sk-live-LOGTEST99' }));
  expect(spy).toHaveBeenCalledTimes(1);
  const line = String(spy.mock.calls[0][0]);
  expect(line).not.toContain('sk-live-LOGTEST99');
  expect(line).toContain('[redacted]');
  expect(JSON.parse(line).event).toBe('mcp.failure');
});

it('lines without secrets are written unchanged', () => {
  const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
  const line = JSON.stringify({ event: 'ready', port: 4000 });
  writeLogLine(line);
  expect(spy.mock.calls[0][0]).toBe(line);
});

it('the server log records go through writeLogLine, not console.log', () => {
  const index = readFileSync(join(__dirname, '../server/index.ts'), 'utf8');
  const mcp = readFileSync(join(__dirname, '../server/mcp-client.ts'), 'utf8');
  expect(index).not.toMatch(/console\.log\(\s*logRecord\(/);
  expect(index).toMatch(/writeLogLine\(\s*logRecord\('shutdown'\)/);
  expect(mcp).toMatch(/writeLogLine\(mcpFailureRecord/);
});
