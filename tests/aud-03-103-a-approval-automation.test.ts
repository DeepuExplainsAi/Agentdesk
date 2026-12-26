import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import {
  loadApprovalAutomation,
  saveApprovalAutomation,
  isAutoApproved,
  APPROVAL_AUTOMATION_VERSION,
} from '../server/approval-automation';

// Spec file 03 row 196 (AUD-03-103), slice A: approval automation version 3. Deny-all is the default. A global turbo toggle
// approves everything. Per-agent auto-approve sets approve only the listed tools. The repository holds no version 1 or 2
// approval records (no prior shape exists to migrate), so version 3 is the only stored shape.
const fresh = () => new Store(mkdtempSync(join(tmpdir(), 'ad-103a-')));

it('the default is version 3 with deny-all: nothing is auto-approved', () => {
  const store = fresh();
  const settings = loadApprovalAutomation(store);
  expect(settings).toEqual({ version: 3, turbo: false, autoApproveByAgent: {} });
  expect(isAutoApproved(settings, 'agent-1', 'shell.run')).toBe(false);
});

it('the turbo toggle approves every tool for every agent', () => {
  const store = fresh();
  saveApprovalAutomation(store, { version: 3, turbo: true, autoApproveByAgent: {} });
  expect(isAutoApproved(loadApprovalAutomation(store), 'agent-2', 'anything')).toBe(true);
});

it('a per-agent set approves only its listed tools for that agent', () => {
  const store = fresh();
  saveApprovalAutomation(store, { version: 3, turbo: false, autoApproveByAgent: { 'agent-1': ['fs.read'] } });
  const settings = loadApprovalAutomation(store);
  expect(isAutoApproved(settings, 'agent-1', 'fs.read')).toBe(true);
  expect(isAutoApproved(settings, 'agent-1', 'shell.run')).toBe(false);
  expect(isAutoApproved(settings, 'agent-2', 'fs.read')).toBe(false);
});

it('a record with another version is refused, and the version constant is 3', () => {
  const store = fresh();
  expect(APPROVAL_AUTOMATION_VERSION).toBe(3);
  store.put('approvalAutomation', { id: 'settings', version: 2, turbo: true, autoApproveByAgent: {} });
  expect(() => loadApprovalAutomation(store)).toThrow(/version/i);
});
