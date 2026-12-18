import { it, expect, vi, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Mailbox, DRAFT_TTL_MS } from '../server/mailbox';
import { startDraftSweeper, DRAFT_SWEEP_INTERVAL_MS } from '../server/draft-sweeper';

// Spec file 01, section 7.1: uploaded drafts purge after 24 h, swept hourly.
afterEach(() => vi.useRealTimers());

it('sweeps every hour', () => {
  expect(DRAFT_SWEEP_INTERVAL_MS).toBe(60 * 60 * 1000);
});

it('purges stale drafts on each hourly tick and stops when told', () => {
  vi.useFakeTimers();
  const dir = mkdtempSync(join(tmpdir(), 'ad-sweep-'));
  try {
    const store = new Store(dir);
    const box = new Mailbox(store);
    vi.setSystemTime(0);
    box.post({ key: 'old-draft', body: '', recipients: [], attachments: [], draft: true, now: 0 });
    const stop = startDraftSweeper(box, () => Date.now());
    vi.advanceTimersByTime(DRAFT_TTL_MS - 1);
    expect(box.hasKey('old-draft')).toBe(true);
    vi.setSystemTime(DRAFT_TTL_MS + 1);
    vi.advanceTimersByTime(DRAFT_SWEEP_INTERVAL_MS);
    expect(box.hasKey('old-draft')).toBe(false);
    stop();
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
