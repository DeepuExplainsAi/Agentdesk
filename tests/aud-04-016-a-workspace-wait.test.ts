// AUD-04-016-A: workspace readiness wait. Up to 120,000 ms; past that, startup reports degraded timing diagnostics.
import { describe, it, expect } from 'vitest';
import { WORKSPACE_WAIT_MS, workspaceWaitState } from '../server/workspace-wait';

describe('workspace wait guard', () => {
  it('uses a 120,000 ms readiness timeout', () => {
    expect(WORKSPACE_WAIT_MS).toBe(120_000);
  });

  it('is ready as soon as the workspace is ready', () => {
    expect(workspaceWaitState({ startedAt: 0, now: 5_000, ready: true })).toBe('ready');
  });

  it('keeps waiting before the timeout', () => {
    expect(workspaceWaitState({ startedAt: 0, now: 119_999, ready: false })).toBe('waiting');
  });

  it('is degraded at or after the timeout when still not ready', () => {
    expect(workspaceWaitState({ startedAt: 0, now: 120_000, ready: false })).toBe('degraded');
  });

  it('reports ready even after the timeout if the workspace becomes ready', () => {
    expect(workspaceWaitState({ startedAt: 0, now: 200_000, ready: true })).toBe('ready');
  });
});
